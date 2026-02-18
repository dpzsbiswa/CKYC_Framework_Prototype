import { Link } from 'react-router-dom';
import { useState } from 'react';
import { CheckCircle, ArrowRight, FileText, UserCheck, Shield, Award, Building2, Phone, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const features = [
  'Unified KYC verification across financial institutions',
  'Secure document storage with end-to-end encryption',
  'Real-time application tracking and status updates',
  'Compliant with Nepal Rastra Bank regulations',
];

export default function Landing() {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [nrbOpen, setNrbOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-secondary/5" />
        <div className="relative container mx-auto px-4 py-8">
          <nav className="flex items-center justify-between mb-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <Shield className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">CKYC Nepal</h1>
                <p className="text-xs text-muted-foreground">Central KYC Registry</p>
              </div>
            </div>
            
          </nav>

          <div className="max-w-4xl mx-auto text-center mb-16">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 tracking-tight">
              <span className="gradient-text">AI-Enabled Centralized KYC</span>
              <br />
              for Nepal's Financial Sector
            </h2>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              A secure, unified platform for KYC verification, reducing redundancy 
              and enhancing compliance across all financial institutions.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <Link to="/ckyc/customer">
                <Button variant="hero" size="xl">
                  Login
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
              <Link to="/customer/register">
                <Button variant="outline" size="xl">
                  Register for CKYC
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="h-4 w-4 text-success flex-shrink-0" />
                  <span className="text-left">{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* CKYC System Flow */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h3 className="text-2xl md:text-3xl font-bold mb-4">How CKYC System Works</h3>
            <p className="text-muted-foreground max-w-3xl mx-auto">
              A streamlined process for centralized KYC verification across Nepal's financial sector
            </p>
          </div>

          <div className="max-w-5xl mx-auto">
            <div className="space-y-8">
              {/* Step 1 */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-xl">
                  1
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <FileText className="h-6 w-6 text-primary" />
                    <h4 className="text-xl font-semibold">Customer Registration & Application</h4>
                  </div>
                  <p className="text-muted-foreground">
                    Customers register on the platform and create a KYC application. They provide personal information 
                    and upload required documents (NID, secondary identification). The application is submitted for verification.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-info to-primary flex items-center justify-center text-white font-bold text-xl">
                  2
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Building2 className="h-6 w-6 text-info" />
                    <h4 className="text-xl font-semibold">Reporting Entity Verification</h4>
                  </div>
                  <p className="text-muted-foreground">
                    A designated Reporting Entity reviews the application, verifies the submitted documents, 
                    and confirms the customer's identity. OTP verification ensures secure processing.
                  </p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-success to-primary flex items-center justify-center text-white font-bold text-xl">
                  3
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Shield className="h-6 w-6 text-success" />
                    <h4 className="text-xl font-semibold">CKYC Registry Review</h4>
                  </div>
                  <p className="text-muted-foreground">
                    The verified application is sent to the Central KYC Registry. Registry administrators 
                    perform final review, cross-check with NID database, and ensure compliance with regulations.
                  </p>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-warning to-primary flex items-center justify-center text-white font-bold text-xl">
                  4
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Award className="h-6 w-6 text-warning" />
                    <h4 className="text-xl font-semibold">KIN Generation & Approval</h4>
                  </div>
                  <p className="text-muted-foreground">
                    Upon approval, the Registry generates a unique KYC Identification Number (KIN) for the customer. 
                    This KIN serves as a universal identifier across all financial institutions in Nepal.
                  </p>
                </div>
              </div>

              {/* Step 5 */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-br from-accent to-primary flex items-center justify-center text-white font-bold text-xl">
                  5
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <UserCheck className="h-6 w-6 text-accent" />
                    <h4 className="text-xl font-semibold">BFI Verification</h4>
                  </div>
                  <p className="text-muted-foreground">
                    Banks and Financial Institutions (BFIs) can verify customers instantly using their KIN. 
                    This eliminates redundant KYC processes and enables seamless onboarding across the financial sector.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-12 p-6 bg-background rounded-lg border border-border">
              <h4 className="font-semibold mb-2">Benefits of Centralized KYC</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
                  <span>One-time KYC verification valid across all financial institutions</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
                  <span>Reduced processing time and costs for both customers and institutions</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
                  <span>Enhanced security with encrypted data storage and audit trails</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
                  <span>Compliance with Nepal Rastra Bank regulations and standards</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-6">
            {/* Contact Information */}
            <div>
              <h4 className="font-semibold mb-3">Contact Us</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  <span>+977-1-4410208</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>Nepal Rastra Bank, Baluwatar, Kathmandu, Nepal</span>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="font-semibold mb-3">Quick Links</h4>
              <div className="space-y-2 text-sm">
                <button 
                  onClick={() => setPrivacyOpen(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors block"
                >
                  Privacy Policy
                </button>
                <button 
                  onClick={() => setNrbOpen(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors block"
                >
                  NRB Regulations
                </button>
              </div>
            </div>

            {/* Copyright */}
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <span className="text-sm text-muted-foreground">
                © 2026 CKYC Nepal Registry. All rights reserved.
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Privacy Policy Dialog */}
      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Privacy Policy</DialogTitle>
            <DialogDescription>
              How we collect, use, and protect your personal information
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <section>
              <h3 className="font-semibold text-foreground mb-2">1. Information We Collect</h3>
              <p className="mb-2">
                The Central KYC Registry collects the following information to provide KYC services:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Personal identification information (Name, Date of Birth, Address)</li>
                <li>National Identification Document (NID) number (stored in encrypted format)</li>
                <li>Contact information (Email, Phone Number)</li>
                <li>Document images (NID, Secondary Identification)</li>
                <li>Application status and verification history</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">2. How We Use Your Information</h3>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>To verify your identity and process KYC applications</li>
                <li>To generate and manage your KYC Identification Number (KIN)</li>
                <li>To enable financial institutions to verify your identity</li>
                <li>To maintain audit trails for compliance purposes</li>
                <li>To communicate with you regarding your application status</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">3. Data Security</h3>
              <p className="mb-2">
                We implement industry-standard security measures to protect your data:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>End-to-end encryption for sensitive data (AES-256-GCM)</li>
                <li>NID numbers are hashed and never stored in plaintext</li>
                <li>Secure document storage with access controls</li>
                <li>Regular security audits and monitoring</li>
                <li>Role-based access control for all system users</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">4. Data Sharing</h3>
              <p>
                Your KYC information is shared only with:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Authorized Reporting Entities for verification purposes</li>
                <li>Banks and Financial Institutions (BFIs) when you use your KIN</li>
                <li>Nepal Rastra Bank for regulatory compliance</li>
                <li>NID Administration for identity verification</li>
              </ul>
              <p className="mt-2">
                We do not sell or share your personal information with third parties for marketing purposes.
              </p>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">5. Your Rights</h3>
              <p>You have the right to:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Access your personal information</li>
                <li>Request correction of inaccurate data</li>
                <li>Request deletion of your account (subject to regulatory requirements)</li>
                <li>File a complaint regarding data handling</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">6. Data Retention</h3>
              <p>
                We retain your KYC data as required by Nepal Rastra Bank regulations and for the duration 
                necessary to provide services. Audit logs are maintained for compliance purposes.
              </p>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">7. Contact</h3>
              <p>
                For privacy-related inquiries, contact us at: <strong>+977-1-4410208</strong> or visit 
                Nepal Rastra Bank, Baluwatar, Kathmandu, Nepal.
              </p>
            </section>
          </div>
        </DialogContent>
      </Dialog>

      {/* NRB Regulations Dialog */}
      <Dialog open={nrbOpen} onOpenChange={setNrbOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nepal Rastra Bank (NRB) Regulations</DialogTitle>
            <DialogDescription>
              Regulatory framework governing the Central KYC Registry
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <section>
              <h3 className="font-semibold text-foreground mb-2">1. Legal Framework</h3>
              <p>
                The Central KYC Registry operates under the authority of Nepal Rastra Bank (NRB) and complies 
                with the following regulatory frameworks:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4 mt-2">
                <li>Nepal Rastra Bank Act, 2002</li>
                <li>Anti-Money Laundering Act, 2008</li>
                <li>Banking and Financial Institutions Act</li>
                <li>NRB Directives on KYC/AML/CFT</li>
                <li>Data Protection and Privacy Guidelines</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">2. KYC Requirements</h3>
              <p className="mb-2">All financial institutions must comply with the following KYC requirements:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Verify customer identity using valid National Identification Document (NID)</li>
                <li>Obtain and verify secondary identification documents</li>
                <li>Maintain updated customer information</li>
                <li>Conduct periodic KYC reviews as per NRB guidelines</li>
                <li>Report suspicious transactions to the Financial Intelligence Unit (FIU)</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">3. Central KYC Registry Mandate</h3>
              <p className="mb-2">The Central KYC Registry is established to:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Eliminate redundant KYC processes across financial institutions</li>
                <li>Provide a single source of verified customer identity</li>
                <li>Issue unique KYC Identification Numbers (KIN) to verified customers</li>
                <li>Maintain a centralized database of KYC records</li>
                <li>Enable real-time verification for financial institutions</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">4. Reporting Entity Responsibilities</h3>
              <p className="mb-2">Designated Reporting Entities must:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Verify customer documents and information accurately</li>
                <li>Conduct in-person verification when required</li>
                <li>Maintain confidentiality of customer information</li>
                <li>Report verification results to the Registry within specified timelines</li>
                <li>Comply with all NRB directives and guidelines</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">5. Financial Institution Obligations</h3>
              <p className="mb-2">Banks and Financial Institutions (BFIs) must:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Accept KIN as valid KYC verification for customer onboarding</li>
                <li>Verify KIN through the Registry before providing services</li>
                <li>Update customer information in the Registry when changes occur</li>
                <li>Maintain audit trails of all KYC verifications</li>
                <li>Report any discrepancies or issues to the Registry</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">6. Data Protection and Privacy</h3>
              <p className="mb-2">The Registry ensures:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Encryption of all sensitive personal data</li>
                <li>Secure storage and transmission of information</li>
                <li>Access controls based on role and necessity</li>
                <li>Compliance with data protection regulations</li>
                <li>Regular security audits and assessments</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">7. Compliance and Monitoring</h3>
              <p>
                Nepal Rastra Bank monitors compliance with these regulations through regular inspections, 
                audits, and reporting requirements. Non-compliance may result in penalties, sanctions, 
                or revocation of licenses as per NRB directives.
              </p>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">8. Updates and Amendments</h3>
              <p>
                These regulations may be updated periodically by Nepal Rastra Bank. All stakeholders 
                will be notified of significant changes. The latest version of regulations is available 
                on the NRB website.
              </p>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">9. Contact for Regulatory Inquiries</h3>
              <p>
                For regulatory inquiries, contact Nepal Rastra Bank at: <strong>+977-1-4410208</strong> 
                or visit Baluwatar, Kathmandu, Nepal.
              </p>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
