import PDFDocument from 'pdfkit';
import { config } from '../config/env.js';

// Color scheme
const COLORS = {
  primary: '#3b82f6',
  primaryDark: '#2563eb',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#06b6d4',
  gray: '#6b7280',
  grayLight: '#f3f4f6',
  grayDark: '#1f2937',
  border: '#e5e7eb',
};

/**
 * Draw a rounded rectangle
 */
function drawRoundedRect(doc, x, y, width, height, radius = 5) {
  doc.path(`M ${x + radius} ${y}
    L ${x + width - radius} ${y}
    Q ${x + width} ${y} ${x + width} ${y + radius}
    L ${x + width} ${y + height - radius}
    Q ${x + width} ${y + height} ${x + width - radius} ${y + height}
    L ${x + radius} ${y + height}
    Q ${x} ${y + height} ${x} ${y + height - radius}
    L ${x} ${y + radius}
    Q ${x} ${y} ${x + radius} ${y}
    Z`).fill();
}

/**
 * Draw a colored box with text
 */
function drawStatBox(doc, x, y, width, height, title, value, subtitle, color) {
  // Background
  doc.save();
  doc.fillColor(color);
  drawRoundedRect(doc, x, y, width, height, 8);
  doc.restore();
  
  // Border
  doc.rect(x, y, width, height).stroke(COLORS.border);
  
  // Title
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#ffffff');
  doc.text(title, x + 15, y + 12, { width: width - 30 });
  
  // Value
  doc.fontSize(32).font('Helvetica-Bold');
  doc.text(value, x + 15, y + 28, { width: width - 30 });
  
  // Subtitle
  doc.fontSize(9).font('Helvetica').fillColor('#ffffff').opacity(0.9);
  doc.text(subtitle, x + 15, y + height - 20, { width: width - 30 });
  
  doc.fillColor('#000000');
}

/**
 * Draw a progress bar
 */
function drawProgressBar(doc, x, y, width, height, percentage, color) {
  const barWidth = (width * percentage) / 100;
  
  // Background
  doc.rect(x, y, width, height).fill(COLORS.grayLight);
  
  // Progress
  doc.fillColor(color);
  doc.rect(x, y, barWidth, height).fill();
  
  // Border
  doc.fillColor('#000000');
  doc.rect(x, y, width, height).stroke(COLORS.border);
  
  // Percentage text
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#000000');
  const textX = x + width / 2;
  const textY = y + height / 2 - 4;
  doc.text(`${percentage}%`, textX, textY, { align: 'center', width: width });
}

/**
 * Add page header
 */
function addPageHeader(doc, pageNum, totalPages, reportDate) {
  const headerY = 30;
  
  // Header background
  doc.save();
  doc.fillColor(COLORS.primary);
  doc.rect(0, 0, doc.page.width, 90).fill();
  doc.restore();
  
  // Title
  doc.fontSize(20).font('Helvetica-Bold').fillColor('#ffffff');
  doc.text('CKYC Nepal', 50, headerY, { width: 200 });
  
  // Subtitle
  doc.fontSize(12).font('Helvetica').fillColor('#ffffff').opacity(0.9);
  doc.text('Centralized KYC System', 50, headerY + 25, { width: 200 });
  
  // Report title
  doc.fontSize(16).font('Helvetica-Bold').fillColor('#ffffff');
  doc.text('Overall Report Summary', doc.page.width - 250, headerY, { width: 200, align: 'right' });
  
  // Date
  doc.fontSize(9).font('Helvetica').fillColor('#ffffff').opacity(0.9);
  doc.text(reportDate, doc.page.width - 250, headerY + 20, { width: 200, align: 'right' });
  
  // Page number
  doc.fontSize(10).font('Helvetica').fillColor('#ffffff').opacity(0.8);
  doc.text(`Page ${pageNum} of ${totalPages}`, doc.page.width - 250, headerY + 35, { width: 200, align: 'right' });
  
  doc.fillColor('#000000');
  doc.y = 110;
}

/**
 * Add page footer
 */
function addPageFooter(doc, reportDate) {
  const footerY = doc.page.height - 50;
  
  // Footer background
  doc.save();
  doc.fillColor(COLORS.primary);
  doc.rect(0, footerY, doc.page.width, 50).fill();
  doc.restore();
  
  // Footer text - Date
  doc.fontSize(9).font('Helvetica').fillColor('#ffffff').opacity(0.9);
  doc.text(
    `Report Date: ${reportDate}`,
    50,
    footerY + 10,
    { width: 200 }
  );
  
  // Footer text - Copyright
  doc.fontSize(9).font('Helvetica').fillColor('#ffffff');
  doc.text(
    `© ${new Date().getFullYear()} CKYC Nepal. All rights reserved. | This is an automated report.`,
    doc.page.width / 2 - 150,
    footerY + 10,
    { align: 'center', width: 300 }
  );
  
  doc.fillColor('#000000');
}

/**
 * Generate PDF report from CKYC Overall Report data
 */
export async function generateReportPDF(reportData, aiStats = null) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ 
        margin: 0, 
        size: 'A4',
        info: {
          Title: 'CKYC Overall Report Summary',
          Author: 'CKYC Nepal System',
          Subject: 'CKYC Overall Report',
          Creator: 'CKYC Nepal',
        }
      });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const { totals, approvalRate, pendingAging, todayStats, last7DaysStats, topReportingEntities, dailyTrends, statusBreakdown } = reportData;
      
      // Format date
      const reportDate = new Date().toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        timeZone: 'Asia/Kathmandu'
      });
      const reportTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kathmandu'
      });

      let pageNum = 1;
      const totalPages = aiStats ? 5 : 4;

      // ========== COVER PAGE ==========
      addPageHeader(doc, pageNum++, totalPages, reportDate);
      
      // Cover content - ensure proper positioning
      doc.y = 150;
      doc.fontSize(32).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('CKYC Overall Report', 50, doc.y, { align: 'center', width: doc.page.width - 100 });
      
      doc.y += 45;
      doc.fontSize(16).font('Helvetica').fillColor(COLORS.gray);
      doc.text('Comprehensive System Analysis & Statistics', 50, doc.y, { align: 'center', width: doc.page.width - 100 });
      
      doc.y += 40;
      doc.fontSize(12).font('Helvetica').fillColor(COLORS.gray);
      doc.text(`Generated on: ${reportDate} at ${reportTime}`, 50, doc.y, { align: 'center', width: doc.page.width - 100 });
      
      doc.y += 20;
      doc.fontSize(11).font('Helvetica').fillColor(COLORS.gray);
      doc.text('Nepal Standard Time (GMT+5:45)', 50, doc.y, { align: 'center', width: doc.page.width - 100 });
      
      // Executive Summary Box - position it properly above footer
      doc.y += 50;
      const summaryBoxY = doc.y;
      const summaryBoxHeight = doc.page.height - summaryBoxY - 70; // Leave space for footer
      doc.save();
      doc.fillColor(COLORS.grayLight);
      drawRoundedRect(doc, 50, summaryBoxY, doc.page.width - 100, summaryBoxHeight, 10);
      doc.restore();
      
      doc.rect(50, summaryBoxY, doc.page.width - 100, summaryBoxHeight).stroke(COLORS.border);
      
      doc.fontSize(16).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('Executive Summary', 70, summaryBoxY + 20, { width: doc.page.width - 140 });
      
      doc.fontSize(11).font('Helvetica').fillColor(COLORS.grayDark);
      const summaryText = `This report provides a comprehensive overview of the CKYC Nepal system performance, including application statistics, entity overview, processing metrics, and AI/OCR performance indicators. All data is current as of the report generation time.`;
      doc.text(summaryText, 70, summaryBoxY + 50, { width: doc.page.width - 140, lineGap: 5 });
      
      addPageFooter(doc, reportDate);
      doc.addPage();

      // ========== KEY STATISTICS PAGE ==========
      addPageHeader(doc, pageNum++, totalPages, reportDate);
      
      doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('Key Performance Indicators', 50, doc.y, { width: doc.page.width - 100 });
      doc.moveDown(0.8);
      
      // Statistics in a grid layout with colors
      let statsY = doc.y;
      const statsWidth = 240;
      const statsHeight = 100;
      let statsX = 50;

      // Total Applications
      drawStatBox(doc, statsX, statsY, statsWidth, statsHeight, 
        'TOTAL APPLICATIONS', 
        totals.applications.toLocaleString(), 
        `${todayStats.applications} new today`,
        COLORS.primary
      );

      // KINs Issued
      statsX += statsWidth + 15;
      drawStatBox(doc, statsX, statsY, statsWidth, statsHeight,
        'KINs ISSUED',
        totals.kinIssued.toLocaleString(),
        `${todayStats.approved} approved today`,
        COLORS.success
      );

      // New row
      statsY += statsHeight + 15;
      statsX = 50;

      // Pending Review
      drawStatBox(doc, statsX, statsY, statsWidth, statsHeight,
        'PENDING REVIEW',
        totals.pending.toLocaleString(),
        `${todayStats.pending} pending today`,
        COLORS.warning
      );

      // Approval Rate
      statsX += statsWidth + 15;
      drawStatBox(doc, statsX, statsY, statsWidth, statsHeight,
        'APPROVAL RATE',
        `${approvalRate}%`,
        `${last7DaysStats.approved} approved in last 7 days`,
        COLORS.info
      );

      doc.y = statsY + statsHeight + 30;

      // Additional metrics
      doc.fontSize(18).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('Additional Metrics', 50, doc.y, { width: doc.page.width - 100 });
      doc.moveDown(0.5);

      const metricsY = doc.y;
      const metricsWidth = (doc.page.width - 120) / 3;
      const metricsHeight = 60;
      let metricsX = 50;

      // Rejected
      doc.save();
      doc.fillColor(COLORS.grayLight);
      drawRoundedRect(doc, metricsX, metricsY, metricsWidth, metricsHeight, 6);
      doc.restore();
      doc.rect(metricsX, metricsY, metricsWidth, metricsHeight).stroke(COLORS.border);
      doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.gray);
      doc.text('REJECTED', metricsX + 10, metricsY + 10);
      doc.fontSize(24).font('Helvetica-Bold').fillColor(COLORS.danger);
      doc.text(totals.rejected.toLocaleString(), metricsX + 10, metricsY + 25);

      // BFI Lookups
      metricsX += metricsWidth + 10;
      doc.save();
      doc.fillColor(COLORS.grayLight);
      drawRoundedRect(doc, metricsX, metricsY, metricsWidth, metricsHeight, 6);
      doc.restore();
      doc.rect(metricsX, metricsY, metricsWidth, metricsHeight).stroke(COLORS.border);
      doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.gray);
      doc.text('BFI LOOKUPS', metricsX + 10, metricsY + 10);
      doc.fontSize(24).font('Helvetica-Bold').fillColor(COLORS.primary);
      doc.text(totals.bfiLookups.toLocaleString(), metricsX + 10, metricsY + 25);

      // Rejected Rate
      metricsX += metricsWidth + 10;
      const rejectionRate = totals.applications > 0 
        ? parseFloat(((totals.rejected / totals.applications) * 100).toFixed(1))
        : 0;
      doc.save();
      doc.fillColor(COLORS.grayLight);
      drawRoundedRect(doc, metricsX, metricsY, metricsWidth, metricsHeight, 6);
      doc.restore();
      doc.rect(metricsX, metricsY, metricsWidth, metricsHeight).stroke(COLORS.border);
      doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.gray);
      doc.text('REJECTION RATE', metricsX + 10, metricsY + 10);
      doc.fontSize(24).font('Helvetica-Bold').fillColor(COLORS.danger);
      doc.text(`${rejectionRate}%`, metricsX + 10, metricsY + 25);

      addPageFooter(doc, reportDate);
      doc.addPage();

      // ========== ENTITY OVERVIEW & PENDING AGING ==========
      addPageHeader(doc, pageNum++, totalPages, reportDate);
      
      // Entity Overview
      doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('Entity Overview', 50, doc.y, { width: doc.page.width - 100 });
      doc.moveDown(0.8);
      
      const entityY = doc.y;
      const entityWidth = (doc.page.width - 120) / 3;
      const entityHeight = 80;
      let entityX = 50;

      const entities = [
        { name: 'Customers', value: totals.customers, color: COLORS.primary },
        { name: 'Reporting Entities', value: totals.reportingEntities, color: COLORS.success },
        { name: 'BFI Institutions', value: totals.bfi, color: COLORS.info },
      ];

      entities.forEach((entity, index) => {
        doc.save();
        doc.fillColor(entity.color);
        drawRoundedRect(doc, entityX, entityY, entityWidth, entityHeight, 8);
        doc.restore();
        doc.rect(entityX, entityY, entityWidth, entityHeight).stroke(COLORS.border);
        
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text(entity.name.toUpperCase(), entityX + 15, entityY + 15, { width: entityWidth - 30 });
        
        doc.fontSize(28).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text(entity.value.toLocaleString(), entityX + 15, entityY + 35, { width: entityWidth - 30 });
        
        if (index < 2) entityX += entityWidth + 10;
      });

      doc.y = entityY + entityHeight + 30;

      // Pending Aging
      if (totals.pending > 0) {
        doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('Pending Applications Aging Analysis', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.8);

        const agingY = doc.y;
        const agingWidth = (doc.page.width - 120) / 4;
        const agingHeight = 90;
        let agingX = 50;

        const agingData = [
          { label: '0-3 Days', value: pendingAging['0-3 days'] || 0, color: COLORS.success },
          { label: '4-7 Days', value: pendingAging['4-7 days'] || 0, color: COLORS.warning },
          { label: '8-14 Days', value: pendingAging['8-14 days'] || 0, color: '#fb923c' },
          { label: '15+ Days', value: pendingAging['15+ days'] || 0, color: COLORS.danger },
        ];

        agingData.forEach((item, index) => {
          doc.save();
          doc.fillColor(item.color);
          drawRoundedRect(doc, agingX, agingY, agingWidth, agingHeight, 8);
          doc.restore();
          doc.rect(agingX, agingY, agingWidth, agingHeight).stroke(COLORS.border);
          
          doc.fontSize(10).font('Helvetica-Bold').fillColor('#ffffff');
          doc.text(item.label, agingX + 10, agingY + 15, { width: agingWidth - 20 });
          
          doc.fontSize(32).font('Helvetica-Bold').fillColor('#ffffff');
          doc.text(String(item.value), agingX + 10, agingY + 35, { width: agingWidth - 20 });
          
          if (index < 3) agingX += agingWidth + 10;
        });

        doc.y = agingY + agingHeight + 30;
      }

      // Top Reporting Entities
      if (topReportingEntities && topReportingEntities.length > 0) {
        doc.fontSize(18).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('Top 10 Reporting Entities by Application Volume', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.5);

        // Table header
        const tableY = doc.y;
        doc.save();
        doc.fillColor(COLORS.primary);
        doc.rect(50, tableY, doc.page.width - 100, 25).fill();
        doc.restore();
        
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text('Rank', 60, tableY + 8);
        doc.text('Entity Name', 100, tableY + 8);
        doc.text('Applications', doc.page.width - 150, tableY + 8, { align: 'right', width: 80 });

        let currentY = tableY + 25;
        topReportingEntities.slice(0, 10).forEach((re, index) => {
          const isEven = index % 2 === 0;
          if (isEven) {
            doc.save();
            doc.fillColor(COLORS.grayLight);
            doc.rect(50, currentY, doc.page.width - 100, 20).fill();
            doc.restore();
          }
          
          doc.fontSize(10).font('Helvetica').fillColor(COLORS.grayDark);
          doc.text(String(index + 1), 60, currentY + 6);
          doc.text(re.reportingEntityName.length > 40 ? re.reportingEntityName.substring(0, 40) + '...' : re.reportingEntityName, 100, currentY + 6, { width: doc.page.width - 250 });
          doc.font('Helvetica-Bold');
          doc.text(re.applicationCount.toLocaleString(), doc.page.width - 150, currentY + 6, { align: 'right', width: 80 });
          
          currentY += 20;
        });

        doc.rect(50, tableY, doc.page.width - 100, currentY - tableY).stroke(COLORS.border);
      }

      addPageFooter(doc, reportDate);
      doc.addPage();

      // ========== AI & OCR STATISTICS ==========
      if (aiStats) {
        addPageHeader(doc, pageNum++, totalPages, reportDate);
        
        doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('AI & OCR Processing Statistics', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.8);

        const { overview } = aiStats;
        
        let aiY = doc.y;
        const aiWidth = (doc.page.width - 120) / 2;
        const aiHeight = 90;
        let aiX = 50;

        // Total OCR Operations
        drawStatBox(doc, aiX, aiY, aiWidth, aiHeight,
          'TOTAL OCR OPERATIONS',
          String(overview.totalDocuments),
          `${overview.validationCount || 0} validations, ${overview.uploadCount || 0} uploads`,
          COLORS.primary
        );

        // Processed with OCR
        aiX += aiWidth + 15;
        drawStatBox(doc, aiX, aiY, aiWidth, aiHeight,
          'PROCESSED WITH OCR',
          String(overview.totalProcessed),
          `${overview.processingRate}% processing rate`,
          COLORS.success
        );

        // New row
        aiY += aiHeight + 15;
        aiX = 50;

        // Average Confidence
        const confidenceColor = overview.avgConfidence >= 85 ? COLORS.success : 
                               overview.avgConfidence >= 70 ? COLORS.warning : COLORS.danger;
        drawStatBox(doc, aiX, aiY, aiWidth, aiHeight,
          'AVERAGE CONFIDENCE',
          `${overview.avgConfidence}%`,
          `${overview.highConfidenceRate}% high confidence (≥85%)`,
          confidenceColor
        );

        // Extraction Success Rate
        aiX += aiWidth + 15;
        const extractionColor = overview.extractionSuccessRate >= 90 ? COLORS.success : COLORS.warning;
        drawStatBox(doc, aiX, aiY, aiWidth, aiHeight,
          'EXTRACTION SUCCESS RATE',
          `${overview.extractionSuccessRate}%`,
          `${overview.extractionSuccessCount} successful extractions`,
          extractionColor
        );

        doc.y = aiY + aiHeight + 30;

        // Additional AI metrics
        doc.fontSize(18).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('Quality Metrics', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.5);

        const qualityY = doc.y;
        const qualityWidth = (doc.page.width - 120) / 2;
        const qualityHeight = 50;
        let qualityX = 50;

        // Low Confidence Events
        doc.save();
        doc.fillColor(overview.lowConfidenceCount > 0 ? '#fef2f2' : COLORS.grayLight);
        drawRoundedRect(doc, qualityX, qualityY, qualityWidth, qualityHeight, 6);
        doc.restore();
        doc.rect(qualityX, qualityY, qualityWidth, qualityHeight).stroke(COLORS.border);
        doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.gray);
        doc.text('LOW CONFIDENCE EVENTS', qualityX + 10, qualityY + 8);
        doc.fontSize(20).font('Helvetica-Bold').fillColor(overview.lowConfidenceCount > 0 ? COLORS.danger : COLORS.success);
        doc.text(`${overview.lowConfidenceCount} (${overview.lowConfidenceRate}%)`, qualityX + 10, qualityY + 22);

        // High Confidence Events
        qualityX += qualityWidth + 15;
        doc.save();
        doc.fillColor(COLORS.grayLight);
        drawRoundedRect(doc, qualityX, qualityY, qualityWidth, qualityHeight, 6);
        doc.restore();
        doc.rect(qualityX, qualityY, qualityWidth, qualityHeight).stroke(COLORS.border);
        doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.gray);
        doc.text('HIGH CONFIDENCE EVENTS', qualityX + 10, qualityY + 8);
        doc.fontSize(20).font('Helvetica-Bold').fillColor(COLORS.success);
        doc.text(`${overview.highConfidenceCount} (${overview.highConfidenceRate}%)`, qualityX + 10, qualityY + 22);

        addPageFooter(doc, reportDate);
        doc.addPage();
      }

      // ========== ACTIVITY TRENDS & SUMMARY ==========
      addPageHeader(doc, pageNum++, totalPages, reportDate);
      
      doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.grayDark);
      doc.text('Activity Trends & Analysis', 50, doc.y, { width: doc.page.width - 100 });
      doc.moveDown(0.8);

      // Activity Summary Boxes
      const activityY = doc.y;
      const activityWidth = (doc.page.width - 120) / 2;
      const activityHeight = 70;
      let activityX = 50;

      // Last 7 Days
      doc.save();
      doc.fillColor(COLORS.primary);
      drawRoundedRect(doc, activityX, activityY, activityWidth, activityHeight, 8);
      doc.restore();
      doc.rect(activityX, activityY, activityWidth, activityHeight).stroke(COLORS.border);
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff');
      doc.text('LAST 7 DAYS', activityX + 15, activityY + 12);
      doc.fontSize(24).font('Helvetica-Bold').fillColor('#ffffff');
      doc.text(`${last7DaysStats.applications} Applications`, activityX + 15, activityY + 30);
      doc.fontSize(10).font('Helvetica').fillColor('#ffffff').opacity(0.9);
      doc.text(`${last7DaysStats.approved} approved`, activityX + 15, activityY + 55);

      // Today
      activityX += activityWidth + 15;
      doc.save();
      doc.fillColor(COLORS.success);
      drawRoundedRect(doc, activityX, activityY, activityWidth, activityHeight, 8);
      doc.restore();
      doc.rect(activityX, activityY, activityWidth, activityHeight).stroke(COLORS.border);
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff');
      doc.text('TODAY', activityX + 15, activityY + 12);
      doc.fontSize(24).font('Helvetica-Bold').fillColor('#ffffff');
      doc.text(`${todayStats.applications} Applications`, activityX + 15, activityY + 30);
      doc.fontSize(10).font('Helvetica').fillColor('#ffffff').opacity(0.9);
      doc.text(`${todayStats.approved} approved, ${todayStats.pending} pending`, activityX + 15, activityY + 55);

      doc.y = activityY + activityHeight + 30;

      // Recent Daily Trends Table
      if (dailyTrends && dailyTrends.length >= 7) {
        doc.fontSize(18).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('Recent Daily Trends (Last 7 Days)', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.5);

        const trendsTableY = doc.y;
        // Table header
        doc.save();
        doc.fillColor(COLORS.primary);
        doc.rect(50, trendsTableY, doc.page.width - 100, 25).fill();
        doc.restore();
        
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text('Date', 60, trendsTableY + 8);
        doc.text('Applications', 200, trendsTableY + 8);
        doc.text('Approved', doc.page.width - 150, trendsTableY + 8, { align: 'right', width: 80 });

        let currentTrendY = trendsTableY + 25;
        dailyTrends.slice(-7).reverse().forEach((day, index) => {
          const isEven = index % 2 === 0;
          if (isEven) {
            doc.save();
            doc.fillColor(COLORS.grayLight);
            doc.rect(50, currentTrendY, doc.page.width - 100, 20).fill();
            doc.restore();
          }
          
          doc.fontSize(10).font('Helvetica').fillColor(COLORS.grayDark);
          doc.text(day.date, 60, currentTrendY + 6);
          doc.text(day.applications.toString(), 200, currentTrendY + 6);
          doc.font('Helvetica-Bold').fillColor(COLORS.success);
          doc.text(day.approved.toString(), doc.page.width - 150, currentTrendY + 6, { align: 'right', width: 80 });
          
          currentTrendY += 20;
        });

        doc.rect(50, trendsTableY, doc.page.width - 100, currentTrendY - trendsTableY).stroke(COLORS.border);
      }

      // Status Breakdown
      if (statusBreakdown && Object.keys(statusBreakdown).length > 0) {
        doc.y += 20;
        doc.fontSize(18).font('Helvetica-Bold').fillColor(COLORS.grayDark);
        doc.text('Application Status Breakdown', 50, doc.y, { width: doc.page.width - 100 });
        doc.moveDown(0.5);

        const statusTableY = doc.y;
        // Table header
        doc.save();
        doc.fillColor(COLORS.primary);
        doc.rect(50, statusTableY, doc.page.width - 100, 25).fill();
        doc.restore();
        
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text('Status', 60, statusTableY + 8);
        doc.text('Count', doc.page.width - 150, statusTableY + 8, { align: 'right', width: 80 });
        doc.text('Percentage', doc.page.width - 80, statusTableY + 8, { align: 'right', width: 30 });

        let currentStatusY = statusTableY + 25;
        const totalApps = totals.applications || 1; // Prevent division by zero
        Object.entries(statusBreakdown).forEach(([status, count], index) => {
          const isEven = index % 2 === 0;
          if (isEven) {
            doc.save();
            doc.fillColor(COLORS.grayLight);
            doc.rect(50, currentStatusY, doc.page.width - 100, 20).fill();
            doc.restore();
          }
          
          const percentage = totalApps > 0 ? parseFloat(((count / totalApps) * 100).toFixed(1)) : 0;
          const statusLabel = status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
          
          doc.fontSize(10).font('Helvetica').fillColor(COLORS.grayDark);
          doc.text(statusLabel, 60, currentStatusY + 6);
          doc.font('Helvetica-Bold');
          doc.text(count.toLocaleString(), doc.page.width - 150, currentStatusY + 6, { align: 'right', width: 80 });
          doc.text(`${percentage}%`, doc.page.width - 80, currentStatusY + 6, { align: 'right', width: 30 });
          
          currentStatusY += 20;
        });

        doc.rect(50, statusTableY, doc.page.width - 100, currentStatusY - statusTableY).stroke(COLORS.border);
      }

      addPageFooter(doc, reportDate);

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
