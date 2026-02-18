import nodemailer from 'nodemailer';
import { config } from '../config/env.js';
import { generateReportPDF } from './pdfGenerator.js';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

/**
 * Send OTP email
 */
export async function sendOtpEmail(email, code, purpose) {
  const purposeText = purpose === 'REGISTER' ? 'registration' : 'verification';
  
  const mailOptions = {
    from: config.smtp.user,
    to: email,
    subject: `CKYC Nepal - ${purposeText.charAt(0).toUpperCase() + purposeText.slice(1)} OTP`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>CKYC Nepal - OTP Verification</h2>
        <p>Your OTP code for ${purposeText} is:</p>
        <div style="background-color: #f0f0f0; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;">
          ${code}
        </div>
        <p>This code will expire in 5 minutes.</p>
        <p>If you did not request this code, please ignore this email.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw error;
  }
}

/**
 * Send KIN delivery email with one-time link
 */
export async function sendKinEmail(email, kinLink) {
  const mailOptions = {
    from: config.smtp.user,
    to: email,
    subject: 'CKYC Nepal - Your KIN is Ready',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>CKYC Nepal - KIN Issued</h2>
        <p>Your KYC Identification Number (KIN) has been issued and is ready for collection.</p>
        <p>Click the link below to view your KIN:</p>
        <div style="margin: 20px 0;">
          <a href="${kinLink}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
            View Your KIN
          </a>
        </div>
        <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 12px; margin: 15px 0;">
          <p style="margin: 0; color: #856404; font-weight: bold;">⚠️ Important:</p>
          <ul style="margin: 8px 0 0 0; padding-left: 20px; color: #856404; font-size: 14px;">
            <li>This link will expire in <strong>${config.app.kinLinkTtlMin} minutes</strong></li>
            <li>This link can <strong>only be used once</strong></li>
            <li>If you received multiple emails, please use the <strong>most recent</strong> link only</li>
            <li>Older links from previous emails will not work</li>
          </ul>
        </div>
        <p>If you did not request this KIN, please contact support immediately.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending KIN email:', error);
    throw error;
  }
}

/**
 * Generate recommendations based on report data
 */
function generateRecommendations(reportData, aiStats) {
  const recommendations = [];
  const { totals, approvalRate, pendingAging, todayStats, last7DaysStats } = reportData;

  // Pending applications recommendations
  if (totals.pending > 0) {
    const totalPending = totals.pending;
    const oldPending = (pendingAging['8-14 days'] || 0) + (pendingAging['15+ days'] || 0);
    
    if (oldPending > 0) {
      recommendations.push({
        priority: 'high',
        title: 'Address Aging Pending Applications',
        description: `You have ${oldPending} applications pending for more than 7 days. Review and process these applications to improve customer satisfaction and reduce backlog.`,
      });
    }
    
    if (pendingAging['15+ days'] > 0) {
      recommendations.push({
        priority: 'critical',
        title: 'Urgent: Applications Over 15 Days',
        description: `${pendingAging['15+ days']} applications have been pending for over 15 days. These require immediate attention to maintain service quality.`,
      });
    }
  }

  // Approval rate recommendations
  if (approvalRate < 50 && totals.applications > 10) {
    recommendations.push({
      priority: 'medium',
      title: 'Review Approval Process',
      description: `Your approval rate is ${approvalRate}%, which is below optimal. Consider reviewing rejection reasons and improving the application process to reduce unnecessary rejections.`,
    });
  }

  // Daily activity recommendations
  if (todayStats.applications === 0 && last7DaysStats.applications < 5) {
    recommendations.push({
      priority: 'low',
      title: 'Increase Application Activity',
      description: 'Application volume is low. Consider outreach programs or process improvements to encourage more applications.',
    });
  }

  // AI/OCR recommendations
  if (aiStats) {
    const { overview } = aiStats;
    
    if (overview.avgConfidence < 70 && overview.totalProcessed > 0) {
      recommendations.push({
        priority: 'medium',
        title: 'Improve OCR Quality',
        description: `Average OCR confidence is ${overview.avgConfidence}%, which is below optimal. Consider improving document quality requirements or OCR processing parameters.`,
      });
    }

    if (overview.lowConfidenceCount > 0) {
      recommendations.push({
        priority: 'medium',
        title: 'Review Low Confidence Documents',
        description: `${overview.lowConfidenceCount} documents have low OCR confidence (<70%). Review these documents and consider manual verification or improved scanning guidelines.`,
      });
    }

    if (overview.processingRate < 90 && overview.totalDocuments > 0) {
      recommendations.push({
        priority: 'low',
        title: 'OCR Processing Rate',
        description: `OCR processing rate is ${overview.processingRate}%. Some documents may not be processing correctly. Review OCR event logs for errors.`,
      });
    }
  }

  // BFI lookup recommendations
  if (totals.bfiLookups === 0 && totals.kinIssued > 0) {
    recommendations.push({
      priority: 'low',
      title: 'BFI Integration',
      description: 'No BFI lookups recorded. Consider promoting BFI integration to increase system utilization.',
    });
  }

  // Reporting entity activity
  if (reportData.topReportingEntities && reportData.topReportingEntities.length > 0) {
    const topRE = reportData.topReportingEntities[0];
    if (topRE.applicationCount > totals.applications * 0.5) {
      recommendations.push({
        priority: 'low',
        title: 'Diversify Reporting Entity Usage',
        description: `${topRE.reportingEntityName} accounts for over 50% of applications. Consider encouraging other reporting entities to increase system diversity.`,
      });
    }
  }

  return recommendations;
}

/**
 * Send CKYC Overall Report summary email with PDF attachment to the Gmail account configured in .env
 */
export async function sendReportSummaryEmail(reportData, aiStats = null) {
  const recommendations = generateRecommendations(reportData, aiStats);
  const { totals, approvalRate, pendingAging, todayStats, last7DaysStats, topReportingEntities, dailyTrends } = reportData;
  
  // Send to the Gmail account from .env (SMTP_USER)
  const recipientEmail = config.smtp.user;
  
  if (!recipientEmail) {
    throw new Error('SMTP_USER not configured in environment variables');
  }
  
  // Format date
  const reportDate = new Date().toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    timeZone: 'Asia/Kathmandu'
  });

  // Generate PDF
  const pdfBuffer = await generateReportPDF(reportData, aiStats);
  const pdfFileName = `CKYC_Report_${new Date().toISOString().split('T')[0]}.pdf`;

  // Calculate trends
  const recentTrend = dailyTrends && dailyTrends.length >= 7 
    ? dailyTrends.slice(-7).reduce((sum, day) => sum + day.applications, 0) 
    : 0;
  const previousWeekTrend = dailyTrends && dailyTrends.length >= 14
    ? dailyTrends.slice(-14, -7).reduce((sum, day) => sum + day.applications, 0)
    : 0;
  const trendDirection = recentTrend > previousWeekTrend ? 'increasing' : recentTrend < previousWeekTrend ? 'decreasing' : 'stable';

  // Build recommendations HTML
  let recommendationsHtml = '';
  if (recommendations.length > 0) {
    const priorityColors = {
      critical: '#dc2626',
      high: '#ea580c',
      medium: '#f59e0b',
      low: '#3b82f6',
    };
    
    recommendations.forEach(rec => {
      const color = priorityColors[rec.priority] || '#6b7280';
      recommendationsHtml += `
        <div style="border-left: 4px solid ${color}; padding: 12px; margin: 12px 0; background-color: #f9fafb;">
          <p style="margin: 0; font-weight: bold; color: ${color}; text-transform: uppercase; font-size: 12px;">
            ${rec.priority} Priority
          </p>
          <p style="margin: 8px 0 4px 0; font-weight: bold; font-size: 16px;">
            ${rec.title}
          </p>
          <p style="margin: 0; color: #4b5563; font-size: 14px;">
            ${rec.description}
          </p>
        </div>
      `;
    });
  } else {
    recommendationsHtml = '<p style="color: #22c55e; font-weight: bold;">✓ All systems operating optimally. No immediate action required.</p>';
  }

  // Top reporting entities HTML
  let topREHtml = '';
  if (topReportingEntities && topReportingEntities.length > 0) {
    topREHtml = '<ul style="margin: 8px 0; padding-left: 20px;">';
    topReportingEntities.slice(0, 5).forEach((re, index) => {
      topREHtml += `<li style="margin: 4px 0;">${index + 1}. ${re.reportingEntityName}: ${re.applicationCount} applications</li>`;
    });
    topREHtml += '</ul>';
  }

  // AI Stats HTML
  let aiStatsHtml = '';
  if (aiStats) {
    const { overview } = aiStats;
    aiStatsHtml = `
      <div style="background-color: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #1f2937;">AI & OCR Processing Statistics</h3>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
          <div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">Total OCR Operations</p>
            <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold;">${overview.totalDocuments}</p>
          </div>
          <div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">Processed with OCR</p>
            <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold;">${overview.totalProcessed}</p>
          </div>
          <div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">Average Confidence</p>
            <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: ${overview.avgConfidence >= 85 ? '#22c55e' : overview.avgConfidence >= 70 ? '#f59e0b' : '#ef4444'}">
              ${overview.avgConfidence}%
            </p>
          </div>
          <div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">Extraction Success Rate</p>
            <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold;">${overview.extractionSuccessRate}%</p>
          </div>
        </div>
      </div>
    `;
  }

  const mailOptions = {
    from: `"CKYC Nepal (No-Reply)" <${config.smtp.user}>`,
    replyTo: 'noreply@ckyc.local',
    to: recipientEmail,
    subject: `CKYC Overall Report Summary - ${reportDate}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
        <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <!-- Header -->
          <div style="border-bottom: 3px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px;">
            <h1 style="margin: 0; color: #1f2937; font-size: 28px;">CKYC Overall Report Summary</h1>
            <p style="margin: 8px 0 0 0; color: #6b7280; font-size: 14px;">Generated on ${reportDate}</p>
            <p style="margin: 4px 0 0 0; color: #9ca3af; font-size: 12px;">This is an automated report. Please do not reply to this email.</p>
            <div style="background-color: #dbeafe; border-left: 4px solid #3b82f6; padding: 12px; margin-top: 16px; border-radius: 4px;">
              <p style="margin: 0; color: #1e40af; font-weight: bold; font-size: 14px;">📎 A detailed PDF report is attached to this email.</p>
            </div>
          </div>

          <!-- Key Statistics -->
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Key Statistics
            </h2>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
              <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; border-left: 4px solid #3b82f6;">
                <p style="margin: 0; font-size: 12px; color: #6b7280; text-transform: uppercase;">Total Applications</p>
                <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; color: #1f2937;">${totals.applications.toLocaleString()}</p>
                <p style="margin: 4px 0 0 0; font-size: 12px; color: #6b7280;">${todayStats.applications} today</p>
              </div>
              <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; border-left: 4px solid #22c55e;">
                <p style="margin: 0; font-size: 12px; color: #6b7280; text-transform: uppercase;">KINs Issued</p>
                <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; color: #1f2937;">${totals.kinIssued.toLocaleString()}</p>
                <p style="margin: 4px 0 0 0; font-size: 12px; color: #6b7280;">${todayStats.approved} today</p>
              </div>
              <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; border-left: 4px solid #f59e0b;">
                <p style="margin: 0; font-size: 12px; color: #6b7280; text-transform: uppercase;">Pending Review</p>
                <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; color: #1f2937;">${totals.pending.toLocaleString()}</p>
                <p style="margin: 4px 0 0 0; font-size: 12px; color: #6b7280;">${todayStats.pending} today</p>
              </div>
              <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px; border-left: 4px solid #8b5cf6;">
                <p style="margin: 0; font-size: 12px; color: #6b7280; text-transform: uppercase;">Approval Rate</p>
                <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; color: #1f2937;">${approvalRate}%</p>
                <p style="margin: 4px 0 0 0; font-size: 12px; color: #6b7280;">${last7DaysStats.approved} approved in last 7 days</p>
              </div>
            </div>
          </div>

          <!-- Entity Overview -->
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Entity Overview
            </h2>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
              <div style="text-align: center; padding: 12px; background-color: #f9fafb; border-radius: 6px;">
                <p style="margin: 0; font-size: 12px; color: #6b7280;">Customers</p>
                <p style="margin: 4px 0 0 0; font-size: 24px; font-weight: bold;">${totals.customers.toLocaleString()}</p>
              </div>
              <div style="text-align: center; padding: 12px; background-color: #f9fafb; border-radius: 6px;">
                <p style="margin: 0; font-size: 12px; color: #6b7280;">Reporting Entities</p>
                <p style="margin: 4px 0 0 0; font-size: 24px; font-weight: bold;">${totals.reportingEntities.toLocaleString()}</p>
              </div>
              <div style="text-align: center; padding: 12px; background-color: #f9fafb; border-radius: 6px;">
                <p style="margin: 0; font-size: 12px; color: #6b7280;">BFI Institutions</p>
                <p style="margin: 4px 0 0 0; font-size: 24px; font-weight: bold;">${totals.bfi.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <!-- Pending Aging -->
          ${totals.pending > 0 ? `
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Pending Applications Aging
            </h2>
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
              <div style="text-align: center; padding: 12px; background-color: #f0fdf4; border-radius: 6px; border: 1px solid #bbf7d0;">
                <p style="margin: 0; font-size: 11px; color: #166534;">0-3 days</p>
                <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: #166534;">${pendingAging['0-3 days'] || 0}</p>
              </div>
              <div style="text-align: center; padding: 12px; background-color: #fefce8; border-radius: 6px; border: 1px solid #fde047;">
                <p style="margin: 0; font-size: 11px; color: #854d0e;">4-7 days</p>
                <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: #854d0e;">${pendingAging['4-7 days'] || 0}</p>
              </div>
              <div style="text-align: center; padding: 12px; background-color: #fff7ed; border-radius: 6px; border: 1px solid #fdba74;">
                <p style="margin: 0; font-size: 11px; color: #9a3412;">8-14 days</p>
                <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: #9a3412;">${pendingAging['8-14 days'] || 0}</p>
              </div>
              <div style="text-align: center; padding: 12px; background-color: #fef2f2; border-radius: 6px; border: 1px solid #fca5a5;">
                <p style="margin: 0; font-size: 11px; color: #991b1b;">15+ days</p>
                <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: #991b1b;">${pendingAging['15+ days'] || 0}</p>
              </div>
            </div>
          </div>
          ` : ''}

          <!-- Top Reporting Entities -->
          ${topREHtml ? `
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Top Reporting Entities
            </h2>
            ${topREHtml}
          </div>
          ` : ''}

          <!-- AI Stats -->
          ${aiStatsHtml}

          <!-- Activity Trends -->
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Activity Trends
            </h2>
            <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px;">
              <p style="margin: 0; font-size: 14px; color: #4b5563;">
                <strong>Last 7 Days:</strong> ${last7DaysStats.applications} applications (${last7DaysStats.approved} approved)
              </p>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: #4b5563;">
                <strong>Today:</strong> ${todayStats.applications} applications (${todayStats.approved} approved, ${todayStats.pending} pending)
              </p>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: #4b5563;">
                <strong>Trend:</strong> Application volume is <strong style="color: ${trendDirection === 'increasing' ? '#22c55e' : trendDirection === 'decreasing' ? '#ef4444' : '#6b7280'}">${trendDirection}</strong>
              </p>
            </div>
          </div>

          <!-- Recommendations -->
          <div style="margin-bottom: 30px;">
            <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px;">
              Recommendations & Future Suggestions
            </h2>
            ${recommendationsHtml}
          </div>

          <!-- Footer -->
          <div style="border-top: 2px solid #e5e7eb; padding-top: 20px; margin-top: 30px; text-align: center;">
            <p style="margin: 0; color: #9ca3af; font-size: 12px;">
              This is an automated email from CKYC Nepal System.<br>
              Please do not reply to this email. For inquiries, contact your system administrator.
            </p>
            <p style="margin: 12px 0 0 0; color: #d1d5db; font-size: 11px;">
              © ${new Date().getFullYear()} CKYC Nepal. All rights reserved.
            </p>
          </div>
        </div>
      </body>
      </html>
    `,
    attachments: [
      {
        filename: pdfFileName,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Report summary email with PDF sent successfully to ${recipientEmail}`);
    return true;
  } catch (error) {
    console.error('Error sending report summary email:', error);
    throw error;
  }
}
