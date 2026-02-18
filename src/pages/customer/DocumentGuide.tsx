import { FileText, CheckCircle, AlertTriangle, Camera, Upload, FileCheck, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Dynamic nav items
const getNavItems = () => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  { label: 'Status Tracker', href: '/customer/status', icon: FileText },
];

export default function DocumentGuide() {
  const navItems = getNavItems();

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Documents Guide</h1>
          <p className="text-muted-foreground mt-2">
            Complete guide to required documents for your CKYC application
          </p>
        </div>

        {/* Overview Alert */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Document Requirements</AlertTitle>
          <AlertDescription>
            To complete your CKYC application, you need to upload clear, readable copies of your identity documents. 
            All documents will be verified using automated OCR (Optical Character Recognition) technology.
          </AlertDescription>
        </Alert>

        {/* Required Documents Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5" />
              Required Documents
            </CardTitle>
            <CardDescription>
              Documents you must upload to complete your application
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* NID Document */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">National ID Card (NID)</h3>
                    <p className="text-sm text-muted-foreground">Nepal Citizenship Certificate or National ID</p>
                  </div>
                </div>
                <Badge variant="destructive">Required</Badge>
              </div>
              
              <div className="pl-13 space-y-3">
                <div>
                  <h4 className="font-medium mb-2">What is accepted:</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                    <li>Nepal Citizenship Certificate (Original or certified copy)</li>
                    <li>National ID Card issued by Government of Nepal</li>
                    <li>Both sides of the document if applicable</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className="font-medium mb-2">Information extracted:</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                    <li>Full name (as per document)</li>
                    <li>Date of Birth</li>
                    <li>NID/Citizenship number</li>
                    <li>Address (if available)</li>
                  </ul>
                </div>
              </div>
            </div>

            <Separator />

            {/* Secondary Document */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-secondary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">Secondary Identity Document</h3>
                    <p className="text-sm text-muted-foreground">Additional proof of identity</p>
                  </div>
                </div>
                <Badge variant="secondary">Optional</Badge>
              </div>
              
              <div className="pl-13 space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Accepted documents:</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                    <li>Valid Passport</li>
                    <li>Driving License</li>
                    <li>Voter ID Card</li>
                    <li>Any other government-issued photo ID</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className="font-medium mb-2">Benefits of uploading:</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                    <li>Faster verification process</li>
                    <li>Higher confidence in identity verification</li>
                    <li>Reduced chances of rejection</li>
                  </ul>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* File Requirements */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              File Requirements
            </CardTitle>
            <CardDescription>
              Technical specifications for document uploads
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  Accepted Formats
                </h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>JPEG/JPG images</li>
                  <li>PNG images</li>
                  <li>PDF documents</li>
                </ul>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  File Size
                </h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Maximum: 10 MB per file</li>
                  <li>Recommended: 1-5 MB</li>
                </ul>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  Image Quality
                </h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Minimum: 800x600 pixels</li>
                  <li>Recommended: 1200x1600 pixels or higher</li>
                  <li>Clear and readable text</li>
                </ul>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  Color Mode
                </h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Color or grayscale</li>
                  <li>High contrast</li>
                  <li>No filters or effects</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tips for Good Photos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Tips for Taking Good Photos
            </CardTitle>
            <CardDescription>
              Best practices to ensure your documents are accepted
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Lighting</h4>
                    <p className="text-sm text-muted-foreground">
                      Use natural light or bright, even lighting. Avoid shadows, glare, or reflections on the document.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Positioning</h4>
                    <p className="text-sm text-muted-foreground">
                      Place the document on a flat, dark surface. Ensure all corners are visible and the document is not cropped.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Focus</h4>
                    <p className="text-sm text-muted-foreground">
                      Make sure the document is in focus. All text should be sharp and readable. Avoid blurry images.
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Orientation</h4>
                    <p className="text-sm text-muted-foreground">
                      Hold your phone or camera straight. The document should appear upright, not rotated or tilted.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Completeness</h4>
                    <p className="text-sm text-muted-foreground">
                      Include the entire document. All edges should be visible. For two-sided documents, upload both sides separately if needed.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div>
                    <h4 className="font-medium mb-1">Condition</h4>
                    <p className="text-sm text-muted-foreground">
                      Ensure the document is not damaged, torn, or has any marks that obscure important information.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Common Issues */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Common Issues & Solutions
            </CardTitle>
            <CardDescription>
              Avoid these common mistakes that can delay your application
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-warning/20 bg-warning/5">
                <h4 className="font-medium text-warning mb-2 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Low OCR Confidence
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  If the system shows low confidence in reading your document:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Retake the photo with better lighting</li>
                  <li>Ensure the document is flat and not curved</li>
                  <li>Check that all text is clearly visible</li>
                  <li>Try scanning instead of photographing</li>
                </ul>
              </div>
              
              <div className="p-4 rounded-lg border border-warning/20 bg-warning/5">
                <h4 className="font-medium text-warning mb-2 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Document Mismatch
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  If information doesn't match your application:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Ensure the name on the document matches your application exactly</li>
                  <li>Verify the date of birth is correct</li>
                  <li>Check that the NID number matches</li>
                  <li>Contact support if there are discrepancies</li>
                </ul>
              </div>
              
              <div className="p-4 rounded-lg border border-warning/20 bg-warning/5">
                <h4 className="font-medium text-warning mb-2 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  File Upload Errors
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  If you encounter upload issues:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-6">
                  <li>Check file size is under 10 MB</li>
                  <li>Verify file format (JPG, PNG, or PDF)</li>
                  <li>Try a different browser or device</li>
                  <li>Ensure stable internet connection</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Verification Process */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5" />
              Verification Process
            </CardTitle>
            <CardDescription>
              What happens after you upload your documents
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-sm font-semibold text-primary">1</span>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Upload & Processing</h4>
                  <p className="text-sm text-muted-foreground">
                    Your document is uploaded securely and processed using OCR technology to extract information automatically.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-sm font-semibold text-primary">2</span>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Data Extraction</h4>
                  <p className="text-sm text-muted-foreground">
                    The system extracts key information like name, date of birth, and NID number from your document.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-sm font-semibold text-primary">3</span>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Verification</h4>
                  <p className="text-sm text-muted-foreground">
                    Extracted data is compared with your application form to ensure consistency and accuracy.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-sm font-semibold text-primary">4</span>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Manual Review (if needed)</h4>
                  <p className="text-sm text-muted-foreground">
                    If there are discrepancies or low confidence, a Reporting Entity will manually review your documents.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle className="h-4 w-4 text-success" />
                </div>
                <div>
                  <h4 className="font-medium mb-1">Approval</h4>
                  <p className="text-sm text-muted-foreground">
                    Once verified, your application proceeds to the next stage of the CKYC process.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security & Privacy */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-primary" />
              Security & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">Your documents are secure:</strong> All uploaded documents are encrypted and stored securely. 
                Access is restricted to authorized personnel only during the verification process.
              </p>
              <p>
                <strong className="text-foreground">Data protection:</strong> We comply with all applicable data protection regulations and 
                your personal information is handled with the utmost care and confidentiality.
              </p>
              <p>
                <strong className="text-foreground">Retention policy:</strong> Documents are retained only as long as necessary for 
                verification and compliance purposes, in accordance with regulatory requirements.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <Button variant="outline" asChild>
            <Link to="/customer/dashboard">Back to Dashboard</Link>
          </Button>
          <Button asChild>
            <Link to="/customer/application/new">Start Application</Link>
          </Button>
        </div>
      </div>
    </PortalLayout>
  );
}
