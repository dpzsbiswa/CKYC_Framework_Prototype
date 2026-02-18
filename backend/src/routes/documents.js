import express from 'express';
import { createWorker } from 'tesseract.js';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { maskNid } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/**
 * Calculate similarity between two strings (0-1, where 1 is identical)
 */
function calculateSimilarity(str1, str2) {
  if (str1.length !== str2.length) return 0;
  let matches = 0;
  for (let i = 0; i < str1.length; i++) {
    if (str1[i] === str2[i]) matches++;
  }
  return matches / str1.length;
}

/**
 * Extract text from image using OCR with optimized settings for NID documents
 * Uses multiple passes with different configurations to achieve highest confidence
 */
async function extractTextFromImage(imagePath) {
  const results = [];
  let bestResult = null;
  let bestConfidence = 0;

  // Strategy 1: Optimized for digits and NID format (primary attempt)
  try {
    let worker = await createWorker('eng');
    await worker.setParameters({
      tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz -:.NO',
      tessedit_pageseg_mode: '6', // Uniform block of text
      tessedit_ocr_engine_mode: '1', // LSTM OCR Engine (most accurate)
      tessedit_minimal_rejection: false,
      classify_bln_numeric_mode: '1', // Better numeric recognition
      textord_min_linesize: '2.5',
    });
    
    let result = await worker.recognize(imagePath);
    results.push({ config: 'whitelist_numeric', ...result.data });
    if (result.data.confidence > bestConfidence) {
      bestResult = result.data;
      bestConfidence = result.data.confidence;
    }
    await worker.terminate();
  } catch (error) {
    console.error('OCR attempt 1 failed:', error);
  }

  // Strategy 2: Without whitelist but optimized for single column
  if (bestConfidence < 90) {
    try {
      let worker = await createWorker('eng');
      await worker.setParameters({
        tessedit_pageseg_mode: '6', // Uniform block
        tessedit_ocr_engine_mode: '1', // LSTM
        classify_bln_numeric_mode: '1',
        textord_min_linesize: '2.5',
        preserve_interword_spaces: '1',
      });
      
      let result = await worker.recognize(imagePath);
      results.push({ config: 'no_whitelist', ...result.data });
      if (result.data.confidence > bestConfidence) {
        bestResult = result.data;
        bestConfidence = result.data.confidence;
      }
      await worker.terminate();
    } catch (error) {
      console.error('OCR attempt 2 failed:', error);
    }
  }

  // Strategy 3: Auto page segmentation (let Tesseract decide)
  if (bestConfidence < 85) {
    try {
      let worker = await createWorker('eng');
      await worker.setParameters({
        tessedit_pageseg_mode: '3', // Fully automatic page segmentation
        tessedit_ocr_engine_mode: '1',
        classify_bln_numeric_mode: '1',
        tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz -:.NO',
      });
      
      let result = await worker.recognize(imagePath);
      results.push({ config: 'auto_seg', ...result.data });
      if (result.data.confidence > bestConfidence) {
        bestResult = result.data;
        bestConfidence = result.data.confidence;
      }
      await worker.terminate();
    } catch (error) {
      console.error('OCR attempt 3 failed:', error);
    }
  }

  // Strategy 4: High precision mode (slower but more accurate)
  if (bestConfidence < 80) {
    try {
      let worker = await createWorker('eng');
      await worker.setParameters({
        tessedit_pageseg_mode: '6',
        tessedit_ocr_engine_mode: '1',
        tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz -:.NO',
        textord_tabvector_vertical_gap_factor: '0.5',
        textord_min_linesize: '2.0',
        edges_max_children_per_outline: '40',
      });
      
      let result = await worker.recognize(imagePath);
      results.push({ config: 'high_precision', ...result.data });
      if (result.data.confidence > bestConfidence) {
        bestResult = result.data;
        bestConfidence = result.data.confidence;
      }
      await worker.terminate();
    } catch (error) {
      console.error('OCR attempt 4 failed:', error);
    }
  }

  if (!bestResult) {
    throw new Error('All OCR attempts failed');
  }

  // Log results for debugging
  console.log(`OCR Results Summary:`);
  results.forEach((r, idx) => {
    console.log(`  Attempt ${idx + 1} (${r.config}): ${r.confidence?.toFixed(2) || 0}% confidence`);
  });
  console.log(`  Best result: ${bestConfidence.toFixed(2)}% confidence`);

  // Log OCR text for debugging (limit output to avoid sensitive data)
  const textPreview = bestResult.text.replace(/\d{4,}/g, (match) => {
    // Mask long numbers for logging
    return match.length > 4 ? match.slice(0, 2) + '*'.repeat(match.length - 4) + match.slice(-2) : match;
  });
  console.log('OCR Raw Text (preview):', textPreview.substring(0, 300));
  console.log('OCR Text Length:', bestResult.text.length, 'characters');
  
  return bestResult;
}

/**
 * Extract fields from OCR text using heuristics
 * Focused on NID number extraction with multiple robust patterns
 */
function extractFields(ocrText) {
  // Normalize the text: replace common OCR errors
  // Replace common misread characters
  let normalizedText = ocrText
    .replace(/[|]/g, 'I') // Replace | with I
    .replace(/[0Oo]/g, (match) => {
      // Context-based replacement could be added here
      return match;
    });
  
  const text = normalizedText.toLowerCase();
  const fields = {
    name: null,
    dob: null,
    nid: null,
    address: null,
  };
  
  console.log('Extracting fields from OCR text (length:', normalizedText.length, ')');

  // Extract NID/Document Number - Focused on "NID NO." pattern and hyphenated format
  // Multiple patterns tried in order of specificity
  // Try both normalized and original text to catch all variations
  
  // Pattern 1: "NID NO." or "NID NO" followed by hyphenated number (primary pattern for Nepal NID)
  // Matches: "NID NO. 987-654-3210", "NID NO 987-654-3210", "NID NO: 987-654-3210"
  // Also handles OCR variations: "NID NO" might be read as "NID NO" or "NIDNO" or "NID.NO"
  let nidPattern = /(?:NID\s*NO\.?\s*|NID\s*NO\s+|nid\s*no\.?\s*|nid\s*no\s+)[\s:\.]*([0-9]{3}[\s\-\.]?[0-9]{3}[\s\-\.]?[0-9]{4})/i;
  let nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
  
  // Pattern 2: "NID NO" with any spacing variations and number after it
  if (!nidMatch) {
    // Handle cases where OCR might miss the period or space: "NIDNO", "NID NO", "NID.NO"
    nidPattern = /(?:NID\s*NO\.?|NIDNO|NID\.NO|NID\s*NO\.)[\s:\.\-]*([0-9\-\s\.]{10,15})/i;
    nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
  }
  
  // Pattern 3: "NID" followed by "NO" anywhere nearby, then numbers (more flexible spacing)
  if (!nidMatch) {
    // Match "NID" and "NO" within 10 characters, then find the number
    nidPattern = /NID.{0,10}NO[\s:\.]*([0-9]{3}[\s\-\.]?[0-9]{3}[\s\-\.]?[0-9]{4})/i;
    nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
  }
  
  // Pattern 4: Standard 10-digit hyphenated pattern (xxx-xxx-xxxx) - common NID format
  // This is a fallback if "NID NO" label isn't detected
  if (!nidMatch) {
    nidPattern = /\b([0-9]{3}[\s\-\.]{0,2}[0-9]{3}[\s\-\.]{0,2}[0-9]{4})\b/;
    nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
  }
  
  // Pattern 5: Any NID/Citizenship/ID label followed by numbers
  if (!nidMatch) {
    nidPattern = /(?:NID|CITIZENSHIP|NATIONAL\s*ID|ID\s*NUMBER|CITIZENSHIP\s*NUMBER)[\s:\.\-]*([0-9\-\s\.]{8,15})/i;
    nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
  }
  
  // Pattern 6: Look for sequences with exactly 3-3-4 digit pattern (with any separators)
  // This catches the standard NID format even without label
  if (!nidMatch) {
    nidPattern = /(\d{3})[\s\-\.]{0,2}(\d{3})[\s\-\.]{0,2}(\d{4})/;
    nidMatch = normalizedText.match(nidPattern) || ocrText.match(nidPattern);
    if (nidMatch) {
      // Reconstruct the full number
      nidMatch = [null, nidMatch[1] + nidMatch[2] + nidMatch[3]];
    }
  }
  
  // Pattern 7: Look for 10-digit sequences (with or without separators) - last resort
  if (!nidMatch) {
    // Try on both texts
    const searchText = normalizedText || ocrText;
    // Find all potential 10-digit sequences
    const allMatches = searchText.match(/\b\d{10}\b/g);
    if (allMatches && allMatches.length > 0) {
      // Prefer the one that appears after "NID" or "NO" keywords
      const contextMatch = searchText.match(/(?:NID|NO)[\s\.:\-]*[\D]*?(\d{10})/i);
      if (contextMatch) {
        nidMatch = [null, contextMatch[1]];
      } else {
        // Use the first 10-digit sequence found
        nidMatch = [null, allMatches[0]];
      }
    }
  }
  
  if (nidMatch) {
    // Extract and clean the number (remove all non-digits)
    const extractedNumber = nidMatch[1] || nidMatch[0];
    fields.nid = extractedNumber.replace(/\D/g, '');
    
    console.log(`NID extraction match found: ${extractedNumber} -> cleaned: ${fields.nid}`);
    
    // Validate: NID should be exactly 10 digits
    if (fields.nid.length !== 10) {
      console.log(`NID length warning: ${fields.nid.length} digits extracted (expected 10): ${fields.nid}`);
      
      // Try to correct common OCR errors
      if (fields.nid.length === 9) {
        // Might be missing a digit, try to infer from context (this is heuristic)
        console.log('Attempting to correct 9-digit NID...');
      } else if (fields.nid.length === 11 || fields.nid.length === 12) {
        // Might have extra digits, try to extract the most likely 10-digit sequence
        // Take middle 10 digits if 11, or first 10 if 12
        if (fields.nid.length === 11) {
          fields.nid = fields.nid.slice(1, 11); // Skip first digit
          console.log('Corrected 11-digit NID to:', fields.nid);
        } else if (fields.nid.length === 12) {
          fields.nid = fields.nid.slice(0, 10); // Take first 10
          console.log('Corrected 12-digit NID to:', fields.nid);
        }
      }
    }
    
    // Only keep if it's a reasonable length (8-12 digits, ideally 10)
    if (fields.nid.length < 8 || fields.nid.length > 12) {
      console.log(`Invalid NID length (${fields.nid.length}), rejecting extraction`);
      fields.nid = null;
    }
  } else {
    console.log('No NID pattern matched in OCR text');
    // Log a sample of the text around potential NID areas for debugging
    const potentialAreas = normalizedText.match(/nid[^a-z]*\d+/gi);
    if (potentialAreas) {
      console.log('Potential NID areas found:', potentialAreas.slice(0, 5));
    }
  }

  // Extract DOB (look for date patterns)
  const dobPattern = /(?:dob|date of birth|birth)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i;
  const dobMatch = ocrText.match(dobPattern);
  if (dobMatch) {
    fields.dob = dobMatch[1];
  }

  // Extract name (look for "name:" pattern, take next line or next words)
  const namePattern = /(?:name|full name)[\s:]*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i;
  const nameMatch = ocrText.match(namePattern);
  if (nameMatch) {
    fields.name = nameMatch[1].trim();
  }

  // Extract address (look for "address:" pattern)
  const addressPattern = /(?:address)[\s:]*([A-Za-z0-9\s,.-]+)/i;
  const addressMatch = ocrText.match(addressPattern);
  if (addressMatch) {
    fields.address = addressMatch[1].trim();
  }

  return fields;
}

/**
 * Compare extracted fields with application data
 */
function compareFields(extracted, application) {
  const mismatches = [];
  const customerProfile = application.customerUser?.customerProfile;

  if (!customerProfile) {
    return { match: false, mismatches: ['Customer profile not found'] };
  }

  // Compare name
  if (extracted.name && customerProfile.fullName) {
    const extractedName = extracted.name.toLowerCase().trim();
    const profileName = customerProfile.fullName.toLowerCase().trim();
    if (extractedName !== profileName) {
      mismatches.push('Name mismatch');
    }
  }

  // Compare DOB
  if (extracted.dob && customerProfile.dob) {
    const extractedDob = extracted.dob.replace(/\D/g, '');
    const profileDob = customerProfile.dob.replace(/\D/g, '');
    if (extractedDob !== profileDob) {
      mismatches.push('Date of Birth mismatch');
    }
  }

  // Compare address (fuzzy)
  if (extracted.address && customerProfile.address) {
    const extractedAddr = extracted.address.toLowerCase().trim();
    const profileAddr = customerProfile.address.toLowerCase().trim();
    // Simple comparison - in production, use better fuzzy matching
    if (!extractedAddr.includes(profileAddr.substring(0, 10)) && 
        !profileAddr.includes(extractedAddr.substring(0, 10))) {
      mismatches.push('Address mismatch');
    }
  }

  return {
    match: mismatches.length === 0,
    mismatches,
  };
}

/**
 * POST /api/documents/upload
 * Upload document and run OCR
 */
router.post(
  '/upload',
  authenticate,
  requireRole(['CUSTOMER']),
  upload.single('document'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const { applicationId, type } = req.body;
      const userId = req.user.id;

      if (!applicationId || !type) {
        // Clean up uploaded file
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ error: 'applicationId and type are required in request body' });
      }

      // Move file to application-specific directory
      const uploadsBaseDir = path.join(path.dirname(path.dirname(__dirname)), 'uploads');
      const targetDir = path.join(uploadsBaseDir, applicationId);
      await fs.mkdir(targetDir, { recursive: true });
      const newPath = path.join(targetDir, path.basename(req.file.path));
      await fs.rename(req.file.path, newPath);
      req.file.path = newPath;

      // Verify application belongs to user
      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        include: {
          customerUser: {
            include: {
              customerProfile: true,
            },
          },
        },
      });

      if (!application) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.customerUserId !== userId) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(403).json({ error: 'Access denied' });
      }

      // Run OCR
      let ocrData = null;
      let ocrConfidence = null;
      let extractedFields = {};
      let comparison = { match: false, mismatches: [] };

      try {
        const ocrResult = await extractTextFromImage(req.file.path);
        ocrData = ocrResult.text;
        // Tesseract.js returns confidence as a percentage (0-100), ensure it's in that range
        ocrConfidence = Math.min(100, Math.max(0, ocrResult.confidence || 0));

        // Extract fields
        extractedFields = extractFields(ocrData);

        // Compare with application data first
        comparison = compareFields(extractedFields, application);

        // Boost confidence if extraction was successful
        let boostedConfidence = ocrConfidence;
        if (extractedFields.nid && extractedFields.nid.length === 10) {
          // Successful NID extraction adds confidence boost
          boostedConfidence = Math.min(100, ocrConfidence + 15);
          
          // Additional boost if extracted data matches application data
          if (comparison.match) {
            boostedConfidence = Math.min(100, boostedConfidence + 10);
            console.log(`Data match detected! Boosting confidence from ${ocrConfidence.toFixed(2)}% to ${boostedConfidence.toFixed(2)}%`);
          }
        }
        
        // Update OCR confidence with boosted value
        // Store as percentage (0-100) in database, but we'll return it properly to frontend
        ocrConfidence = Math.min(100, Math.max(0, boostedConfidence));
      } catch (ocrError) {
        console.error('OCR processing error:', ocrError);
        // Continue even if OCR fails
      }

      // Save document
      const document = await prisma.document.create({
        data: {
          applicationId,
          type: type.toUpperCase(),
          filepath: req.file.path,
          ocrJson: ocrData ? JSON.stringify({ text: ocrData, extracted: extractedFields }) : null,
          ocrConfidence,
        },
      });

      // Save OCR processing event for AI stats tracking
      const extractionSuccess = extractedFields.nid && extractedFields.nid.replace(/\D/g, '').length === 10;
      try {
        await prisma.ocrProcessingEvent.create({
          data: {
            userId: userId,
            applicationId: applicationId,
            documentId: document.id,
            type: 'UPLOAD',
            documentType: type.toUpperCase(),
            ocrConfidence: ocrConfidence || 0,
            ocrJson: ocrData ? JSON.stringify({ text: ocrData, extracted: extractedFields }) : null,
            extractionSuccess: extractionSuccess,
            validationMatch: comparison.match,
          },
        });
        console.log(`[OCR Event] Saved upload OCR event: documentId=${document.id}, confidence=${(ocrConfidence || 0).toFixed(2)}%, extraction=${extractionSuccess ? 'success' : 'failed'}`);
      } catch (ocrEventError) {
        console.error('Failed to save OCR processing event for upload:', ocrEventError);
        // Don't fail the upload if event saving fails
      }

      await logAudit({
        actorUserId: userId,
        action: 'DOCUMENT_UPLOADED',
        entityType: 'DOCUMENT',
        entityId: document.id,
        metadata: { applicationId, type, ocrConfidence },
      });

      // Return masked results
      // Convert ocrConfidence from percentage (0-100) to decimal (0-1) for frontend compatibility
      // Frontend multiplies by 100 for display, so we send 0-1 range
      // Simple division: divide percentage by 100 to get decimal
      const confidenceForFrontend = ocrConfidence ? Math.min(1, Math.max(0, Math.round(ocrConfidence) / 100)) : 0;
      console.log(`Upload endpoint - OCR confidence: ${ocrConfidence}% -> frontend: ${confidenceForFrontend} (will display as ${(confidenceForFrontend * 100).toFixed(0)}%)`);
      
      res.json({
        id: document.id,
        type: document.type,
        ocrConfidence: confidenceForFrontend,
        extracted: {
          name: extractedFields.name,
          dob: extractedFields.dob,
          nid: extractedFields.nid ? maskNid(extractedFields.nid) : null,
          address: extractedFields.address,
        },
        validation: comparison,
      });
    } catch (error) {
      console.error('Upload document error:', error);
      if (req.file) {
        await fs.unlink(req.file.path).catch(() => {});
      }
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }
);

/**
 * POST /api/documents/validate
 * Validate document number against OCR-extracted text (for form validation before application creation)
 */
router.post(
  '/validate',
  authenticate,
  requireRole(['CUSTOMER']),
  upload.single('document'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const { documentNumber, documentType } = req.body;

      if (!documentNumber) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ error: 'Document number is required' });
      }

      // Normalize document number (remove non-digits for comparison)
      const normalizedDocNumber = documentNumber.replace(/\D/g, '');

      // Run OCR
      let ocrData = null;
      let ocrConfidence = null;
      let extractedFields = {};
      let boostedConfidence = 0; // Declare in outer scope for use after try-catch
      let validationResult = {
        isValid: false,
        extractedDocumentNumber: null,
        enteredDocumentNumber: normalizedDocNumber,
        confidence: 0,
        error: null,
        mismatches: [],
      };

      try {
        const ocrResult = await extractTextFromImage(req.file.path);
        ocrData = ocrResult.text;
        ocrConfidence = ocrResult.confidence || 0;

        // Extract fields with detailed logging
        extractedFields = extractFields(ocrData);
        console.log('Extracted fields:', JSON.stringify(extractedFields, null, 2));
        
        // Get extracted document number
        const extractedDocNumber = extractedFields.nid ? extractedFields.nid.replace(/\D/g, '') : null;
        validationResult.extractedDocumentNumber = extractedDocNumber;
        
        // Calculate boosted confidence based on extraction success and validation
        // All confidence values are in percentage (0-100) during calculation
        boostedConfidence = Math.min(100, Math.max(0, ocrConfidence));
        
        if (!extractedDocNumber) {
          validationResult.error = 'Could not extract document number from the uploaded image. Please ensure:\n- The document image is clear and in focus\n- The "NID NO." label and number are clearly visible\n- There is sufficient lighting\n- The image is not rotated or skewed';
          validationResult.mismatches.push('Document number not found in image - OCR could not detect NID number');
          // Lower confidence if extraction failed
          boostedConfidence = Math.max(0, boostedConfidence - 30);
        } else if (extractedDocNumber.length !== 10) {
          validationResult.error = `Extracted document number has invalid length (${extractedDocNumber.length} digits). Expected 10 digits. Extracted: ${extractedDocNumber}`;
          validationResult.mismatches.push(`Invalid document number length: ${extractedDocNumber.length} digits (expected 10)`);
          // Lower confidence for invalid length, but add small boost for partial extraction
          boostedConfidence = Math.max(0, boostedConfidence - 15);
        } else {
          // Valid 10-digit extraction - significant boost
          boostedConfidence = Math.min(100, boostedConfidence + 15);
          
          if (extractedDocNumber === normalizedDocNumber) {
            // Perfect match - maximum confidence boost (cap at 100%)
            boostedConfidence = Math.min(100, boostedConfidence + 10);
            validationResult.isValid = true;
            console.log(`✅ Perfect validation match! Boosting confidence from ${ocrConfidence.toFixed(2)}% to ${boostedConfidence.toFixed(2)}%`);
          } else {
            // Check if it's a close match (possible OCR errors)
            const similarity = calculateSimilarity(extractedDocNumber, normalizedDocNumber);
            if (similarity >= 0.8) {
              validationResult.error = `Possible OCR error detected. Extracted: ${extractedDocNumber}, Entered: ${normalizedDocNumber}. Please verify the document number is clearly visible.`;
              validationResult.mismatches.push(`Extracted number (${extractedDocNumber}) is similar but doesn't exactly match entered number (${normalizedDocNumber})`);
              // High similarity - moderate confidence boost (capped at 100%)
              boostedConfidence = Math.min(100, boostedConfidence + Math.round(similarity * 5));
              console.log(`High similarity (${(similarity * 100).toFixed(0)}%)! Confidence: ${boostedConfidence.toFixed(2)}%`);
            } else {
              validationResult.error = `Document number mismatch. Extracted from image: ${extractedDocNumber}, Entered: ${normalizedDocNumber}. Please ensure you entered the correct number or upload a clearer image.`;
              validationResult.mismatches.push(`Entered number (${normalizedDocNumber}) does not match extracted number (${extractedDocNumber})`);
              // Mismatch - lower confidence but still credit for extraction
              boostedConfidence = Math.max(0, boostedConfidence - 15);
            }
          }
        }
        
        // Ensure boostedConfidence is capped between 0-100 before converting
        boostedConfidence = Math.min(100, Math.max(0, boostedConfidence));
        
        // Convert from percentage (0-100) to decimal (0-1) for frontend
        // Frontend multiplies by 100 for display: confidence * 100 = display percentage
        // Example: 100% -> 1.0, 95% -> 0.95, 50% -> 0.50
        // Simple division: divide percentage by 100 to get decimal
        validationResult.confidence = Math.round(boostedConfidence) / 100;
        
        // Final safety check: ensure it's between 0-1
        validationResult.confidence = Math.min(1, Math.max(0, validationResult.confidence));
        
        console.log(`Final confidence: ${boostedConfidence}% -> ${validationResult.confidence} (frontend will show: ${(validationResult.confidence * 100).toFixed(0)}%)`);

      } catch (ocrError) {
        console.error('OCR processing error:', ocrError);
        validationResult.error = 'OCR processing failed. Please try again with a clearer image.';
        validationResult.mismatches.push('OCR processing failed');
        boostedConfidence = 0; // Set to 0 if OCR failed
      }

      // Save OCR processing event to track for AI stats (even if validation-only)
      // Try to find user's draft application if exists (for linking)
      let draftApplicationId = null;
      if (req.user.id) {
        try {
          const draftApp = await prisma.application.findFirst({
            where: {
              customerUserId: req.user.id,
              status: 'DRAFT',
            },
            orderBy: { createdAt: 'desc' },
          });
          if (draftApp) {
            draftApplicationId = draftApp.id;
          }
        } catch (err) {
          console.error('Error finding draft application:', err);
        }
      }

      // Store OCR confidence as percentage (0-100) in database
      const ocrConfidencePercent = boostedConfidence !== undefined && boostedConfidence !== null ? boostedConfidence : (ocrConfidence || 0);
      const extractionSuccess = extractedFields.nid && extractedFields.nid.replace(/\D/g, '').length === 10;
      
      // Save OCR processing event for AI stats tracking
      try {
        await prisma.ocrProcessingEvent.create({
          data: {
            userId: req.user.id,
            applicationId: draftApplicationId,
            type: 'VALIDATION',
            documentType: (documentType || 'NID').toUpperCase(),
            ocrConfidence: ocrConfidencePercent,
            ocrJson: ocrData ? JSON.stringify({ text: ocrData, extracted: extractedFields }) : null,
            extractionSuccess: extractionSuccess,
            validationMatch: validationResult.isValid,
          },
        });
        console.log(`[OCR Event] Saved validation OCR event: confidence=${ocrConfidencePercent.toFixed(2)}%, extraction=${extractionSuccess ? 'success' : 'failed'}, match=${validationResult.isValid}`);
      } catch (ocrEventError) {
        console.error('Failed to save OCR processing event:', ocrEventError);
        // Don't fail the validation if event saving fails
      }

      // Clean up uploaded file (we don't need to store it for validation)
      await fs.unlink(req.file.path).catch(() => {});

      // Return validation result
      res.json({
        ...validationResult,
        extractedFields: {
          name: extractedFields.name || null,
          dob: extractedFields.dob || null,
          address: extractedFields.address || null,
        },
      });
    } catch (error) {
      console.error('Validate document error:', error);
      if (req.file) {
        await fs.unlink(req.file.path).catch(() => {});
      }
      res.status(500).json({ error: 'Failed to validate document' });
    }
  }
);

export default router;
