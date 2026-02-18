import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ClipboardList, CheckSquare, Send, Mail, ArrowLeft, FileText, User, MapPin, Briefcase, Shield, CheckCircle, Database, AlertCircle, XCircle, Award, Edit2, Save, X } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { reApi } from '@/api/endpoints';
import { maskEmail, maskNid, formatDate } from '@/utils/masking';
import { StatusBadge } from '@/components/StatusBadge';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { isFieldUpdated, getUpdatedFieldClasses } from '@/utils/fieldHighlight';

const navItems = [
  { label: 'Dashboard', href: '/re/dashboard', icon: ClipboardList },
];

interface ApplicationFormData {
  // Section 1: Personal Details
  fullName?: string;
  gender?: string;
  dobAD?: string;
  dobBS?: string;
  maritalStatus?: string;
  spouseName?: string;
  fathersName?: string;
  mothersName?: string;
  grandfathersName?: string;
  livePhoto?: string;

  // Section 2: Primary Identification
  nidNumber?: string;
  nidIssueDate?: string;
  nidFrontImage?: string;

  // Section 3: Secondary Identification
  secondaryDocType?: string;
  secondaryDocNumber?: string;
  secondaryIssuingDistrict?: string;
  secondaryIssueDate?: string;
  secondaryExpiryDate?: string;
  secondaryFrontImage?: string;
  secondaryBackImage?: string;

  // Section 4: Contact Details
  mobileNumber?: string;
  emailAddress?: string;
  alternativeContact?: string;

  // Section 5: Address Details
  permanentProvince?: string;
  permanentDistrict?: string;
  permanentMunicipality?: string;
  permanentWard?: string;
  permanentTole?: string;
  sameAsPermanent?: string;
  currentProvince?: string;
  currentDistrict?: string;
  currentMunicipality?: string;
  currentWard?: string;
  currentTole?: string;

  // Section 6: Occupation & Income
  occupationCategory?: string;
  organizationName?: string;
  designation?: string;
  sourceOfIncome?: string;
  annualIncome?: string;
  monthlyTransactionVolume?: string;

  // Section 7: AML/CFT Declarations
  isPEP?: string;
  isPEPFamily?: string;
  isBeneficialOwner?: string;
  fatcaDeclaration?: string;
  crsDeclaration?: string;
  criminalCaseDeclaration?: string;
  countryOfResidence?: string;
  countryOfTaxResidency?: string;

  // Section 8: Appointment
  appointmentDate?: string;
  reportingEntityId?: string;
}

interface ApplicationDetails {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  appointmentDate?: string;
  customerEmail: string;
  formData: ApplicationFormData | null;
  updatedFields?: string[];
  documentCount?: number;
  verificationStatus?: {
    emailVerified: boolean;
    emailVerifiedAt: string | null;
    nidRecordVerified: boolean;
    nidRecordVerifiedAt: string | null;
  };
}

export default function REVerify() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [application, setApplication] = useState<ApplicationDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isForwarding, setIsForwarding] = useState(false);
  const [verified, setVerified] = useState(false);
  const [isValidatingNid, setIsValidatingNid] = useState(false);
  const [nidValidationResult, setNidValidationResult] = useState<{
    match: boolean;
    mismatches: string[];
    nidMasked?: string;
  } | null>(null);
  const [isMarkingEmailVerified, setIsMarkingEmailVerified] = useState(false);
  const [isMarkingNidVerified, setIsMarkingNidVerified] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [editableFormData, setEditableFormData] = useState<ApplicationFormData | null>(null);

  useEffect(() => {
    if (id) {
      fetchApplication();
    }
  }, [id]);

  const fetchApplication = async () => {
    try {
      setIsLoading(true);
      const response = await reApi.getApplicationById(id!);
      setApplication(response.data);
      setVerified(response.data.status === 'RE_VERIFIED' || response.data.status === 'KIN_ISSUED');
      
      // If KIN_ISSUED and has verification status, check if NID validation was done
      if (response.data.status === 'KIN_ISSUED' && response.data.verificationStatus?.nidRecordVerified) {
        // Set nidValidationResult to indicate it was verified
        setNidValidationResult({
          match: true,
          mismatches: [],
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to load application',
        variant: 'destructive',
      });
      navigate('/re/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkEmailVerified = async () => {
    if (!id) return;
    setIsMarkingEmailVerified(true);
    try {
      await reApi.markEmailVerified(id);
      await fetchApplication(); // Refresh to get updated verification status
      toast({
        title: 'Email Verification Marked',
        description: 'Email verification has been marked as completed.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to mark email verification',
        variant: 'destructive',
      });
    } finally {
      setIsMarkingEmailVerified(false);
    }
  };

  const handleMarkNidVerified = async () => {
    if (!id) return;
    setIsMarkingNidVerified(true);
    try {
      await reApi.markNidVerified(id);
      await fetchApplication(); // Refresh to get updated verification status
      setNidValidationResult({
        match: true,
        mismatches: [],
      });
      toast({
        title: 'NID Record Verification Marked',
        description: 'NID Record validation has been marked as completed.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to mark NID record verification',
        variant: 'destructive',
      });
    } finally {
      setIsMarkingNidVerified(false);
    }
  };

  const handleSendOtp = async () => {
    if (!id) return;
    setIsSendingOtp(true);
    try {
      await reApi.sendOtp(id);
      setOtpSent(true);
      toast({
        title: 'OTP Sent',
        description: 'Verification code has been sent to customer email.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to send OTP',
        variant: 'destructive',
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerify = async () => {
    if (!id || otp.length !== 6) return;
    setIsVerifying(true);
    try {
      await reApi.verify(id, { otp });
      setVerified(true);
      setApplication(prev => prev ? { ...prev, status: 'RE_VERIFIED' } : null);
      toast({
        title: 'OTP Verified',
        description: 'Customer identity confirmed successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Verification Failed',
        description: error.message || 'Invalid OTP. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleForward = async () => {
    if (!id) return;
    setIsForwarding(true);
    try {
      await reApi.forward(id);
      toast({
        title: 'Forwarded to Registry',
        description: 'Application has been sent to CKYC Registry for KIN generation.',
      });
      navigate('/re/dashboard');
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to forward application';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
      // If error is about missing validation, show helpful message
      if (errorMessage.includes('OTP') || errorMessage.includes('NID')) {
        toast({
          title: 'Validation Required',
          description: 'Please complete OTP verification and NID database validation before forwarding.',
          variant: 'default',
        });
      }
    } finally {
      setIsForwarding(false);
    }
  };

  const handleStartEdit = () => {
    setEditableFormData({ ...formData });
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setEditableFormData(null);
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (!id || !editableFormData) return;
    setIsSavingEdit(true);
    try {
      await reApi.updateApplication(id, { formData: editableFormData });
      await fetchApplication();
      setIsEditing(false);
      setEditableFormData(null);
      toast({
        title: 'Application Updated',
        description: 'Application details have been updated successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update application',
        variant: 'destructive',
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleReject = async () => {
    if (!id || !rejectReason.trim()) {
      toast({
        title: 'Reason Required',
        description: 'Please provide a reason for rejection',
        variant: 'destructive',
      });
      return;
    }
    setIsRejecting(true);
    try {
      await reApi.rejectApplication(id, rejectReason);
      toast({
        title: 'Application Rejected',
        description: 'Application has been rejected. Customer can update and resubmit.',
        variant: 'default',
      });
      setShowRejectDialog(false);
      setRejectReason('');
      navigate('/re/dashboard');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to reject application',
        variant: 'destructive',
      });
    } finally {
      setIsRejecting(false);
    }
  };

  const handleValidateWithNid = async () => {
    if (!formData.nidNumber || !formData.emailAddress || !formData.dobAD || !formData.mobileNumber) {
      toast({
        title: 'Missing Information',
        description: 'Please ensure NID, Email, Date of Birth, and Mobile Number are provided in the application.',
        variant: 'destructive',
      });
      return;
    }

    setIsValidatingNid(true);
    try {
      // Extract date from dobAD (format: YYYY-MM-DD)
      const dobForValidation = formData.dobAD;
      
      // Extract digits only from NID and mobile number
      const nidDigits = formData.nidNumber.replace(/\D/g, '');
      const mobileDigits = formData.mobileNumber.replace(/\D/g, '');

      // Get name from form data (fullName)
      const nameForValidation = formData.fullName || '';

      const result = await reApi.validateWithNid({
        nid: nidDigits,
        name: nameForValidation,
        dob: dobForValidation,
        email: formData.emailAddress,
        contactNumber: mobileDigits,
        applicationId: id, // Include applicationId for tracking
      });

      setNidValidationResult(result.data);
      
      if (result.data.match) {
        toast({
          title: 'Validation Successful',
          description: 'All details match with NID Database records.',
        });
        // Refresh application to get updated verification status
        await fetchApplication();
      } else {
        toast({
          title: 'Validation Failed',
          description: `Mismatches found: ${result.data.mismatches.join(', ')}`,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      console.error('NID validation error:', error);
      toast({
        title: 'Validation Error',
        description: error.response?.data?.error || error.message || 'Failed to validate with NID Database',
        variant: 'destructive',
      });
      setNidValidationResult(null);
    } finally {
      setIsValidatingNid(false);
    }
  };

  if (isLoading) {
    return (
      <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <CheckSquare className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading application details...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  if (!application) {
    return (
      <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">Application not found</p>
              <Button onClick={() => navigate('/re/dashboard')} className="mt-4">
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  const formData = (isEditing && editableFormData) ? editableFormData : (application.formData || {});

  return (
    <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Button variant="ghost" onClick={() => navigate('/re/dashboard')} className="mb-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
            <h1 className="text-2xl font-bold">
              {application.status === 'KIN_ISSUED' ? 'View Application Details' : 'Verify Application'}: {application.id}
            </h1>
            <p className="text-muted-foreground">
              {application.status === 'KIN_ISSUED' 
                ? 'KIN has been issued. View details and manage verification flags.' 
                : 'Review customer details and verify identity'}
            </p>
          </div>
          <StatusBadge status={application.status as any} />
        </div>

        {/* KIN Issued Notice */}
        {application.status === 'KIN_ISSUED' && (
          <Card className="border-success/20 bg-success/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Award className="h-5 w-5 text-success" />
                <div>
                  <p className="font-semibold text-success">KIN Issued</p>
                  <p className="text-sm text-muted-foreground">
                    This application has been approved and KIN has been issued. You can view details and manage verification status flags below.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Rejected by Registry Notice - Can forward again */}
        {application.status === 'REJECTED' && (
          <Card className="border-warning/20 bg-warning/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-warning" />
                <div className="flex-1">
                  <p className="font-semibold text-warning">Application Rejected by Registry</p>
                  <p className="text-sm text-muted-foreground">
                    This application was rejected by the KYC Registry. You can update details if needed, complete verifications, and forward again for KIN request.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons for Editing and Rejecting */}
        {['SUBMITTED', 'RE_VERIFIED', 'REJECTED'].includes(application.status) && application.status !== 'KIN_ISSUED' && (
          <Card>
            <CardHeader>
              <CardTitle>Application Actions</CardTitle>
              <CardDescription>Edit application details or reject if needed</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                {!isEditing && (
                  <Button onClick={handleStartEdit} variant="outline" className="flex-1">
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit Application Details
                  </Button>
                )}
                {!isEditing && ['SUBMITTED', 'RE_VERIFIED'].includes(application.status) && (
                  <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
                    <DialogTrigger asChild>
                      <Button variant="destructive" className="flex-1">
                        <XCircle className="h-4 w-4 mr-2" />
                        Reject Application
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Reject Application</DialogTitle>
                        <DialogDescription>
                          Please provide a reason for rejecting this application. The customer will be able to update and resubmit.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div>
                          <Label htmlFor="reject-reason">Rejection Reason</Label>
                          <Textarea
                            id="reject-reason"
                            placeholder="Enter reason for rejection..."
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            rows={4}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
                          Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleReject} disabled={isRejecting || !rejectReason.trim()}>
                          {isRejecting ? 'Rejecting...' : 'Reject Application'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
                {isEditing && (
                  <>
                    <Button onClick={handleSaveEdit} disabled={isSavingEdit} className="flex-1">
                      <Save className="h-4 w-4 mr-2" />
                      {isSavingEdit ? 'Saving...' : 'Save Changes'}
                    </Button>
                    <Button onClick={handleCancelEdit} variant="outline" className="flex-1">
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                  </>
                )}
              </div>
              {isEditing && (
                <div className="mt-4">
                  <Label>Edit Application Data (JSON)</Label>
                  <Textarea
                    value={JSON.stringify(editableFormData || {}, null, 2)}
                    onChange={(e) => {
                      try {
                        const parsed = JSON.parse(e.target.value);
                        setEditableFormData(parsed);
                      } catch (err) {
                        // Invalid JSON, ignore
                      }
                    }}
                    rows={10}
                    className="font-mono text-xs mt-2"
                    placeholder="Edit JSON data..."
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Edit the JSON data above. Make sure it's valid JSON format.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Application Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Application Summary</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Customer Email</p>
              <p className="font-medium">{maskEmail(application.customerEmail)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Submitted</p>
              <p className="font-medium">{formatDate(application.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Appointment Date</p>
              <p className="font-medium">
                {application.appointmentDate ? formatDate(application.appointmentDate) : 'Not set'}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Section 1: Personal Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Section 1: Personal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className={getUpdatedFieldClasses('fullName', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Full Name</p>
                <p className="font-medium">{formData.fullName || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('gender', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Gender</p>
                <p className="font-medium">{formData.gender || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('dobAD', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Date of Birth (A.D.)</p>
                <p className="font-medium">{formData.dobAD || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('dobBS', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Date of Birth (B.S.)</p>
                <p className="font-medium">{formData.dobBS || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('maritalStatus', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Marital Status</p>
                <p className="font-medium">{formData.maritalStatus || 'N/A'}</p>
              </div>
              {formData.maritalStatus === 'Married' && (
                <div className={getUpdatedFieldClasses('spouseName', application.updatedFields)}>
                  <p className="text-sm text-muted-foreground">Spouse's Name</p>
                  <p className="font-medium">{formData.spouseName || 'N/A'}</p>
                </div>
              )}
              <div className={getUpdatedFieldClasses('fathersName', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Father's Name</p>
                <p className="font-medium">{formData.fathersName || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('mothersName', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Mother's Name</p>
                <p className="font-medium">{formData.mothersName || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('grandfathersName', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Grandfather's Name</p>
                <p className="font-medium">{formData.grandfathersName || 'N/A'}</p>
              </div>
            </div>
            {formData.livePhoto && (
              <div>
                <p className="text-sm text-muted-foreground mb-2">Photo Holding NID</p>
                <img src={formData.livePhoto} alt="Live photo" className="h-48 w-auto rounded border" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 2: Primary Identification */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Section 2: Primary Identification (NID)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">NID Number</p>
                <p className="font-medium">{formData.nidNumber ? maskNid(formData.nidNumber) : 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">NID Issue Date</p>
                <p className="font-medium">{formData.nidIssueDate || 'N/A'}</p>
              </div>
            </div>
            {formData.nidFrontImage && (
              <div>
                <p className="text-sm text-muted-foreground mb-2">NID Front Image</p>
                <img src={formData.nidFrontImage} alt="NID Front" className="h-64 w-auto rounded border" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 3: Secondary Identification */}
        {formData.secondaryDocType && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Section 3: Secondary Identification
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Document Type</p>
                  <p className="font-medium">{formData.secondaryDocType}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Document Number</p>
                  <p className="font-medium">{formData.secondaryDocNumber || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Issuing District</p>
                  <p className="font-medium">{formData.secondaryIssuingDistrict || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Issue Date</p>
                  <p className="font-medium">{formData.secondaryIssueDate || 'N/A'}</p>
                </div>
                {formData.secondaryDocType === 'Passport' && (
                  <div>
                    <p className="text-sm text-muted-foreground">Expiry Date</p>
                    <p className="font-medium">{formData.secondaryExpiryDate || 'N/A'}</p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.secondaryFrontImage && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Front Image</p>
                    <img src={formData.secondaryFrontImage} alt="Front" className="h-64 w-auto rounded border" />
                  </div>
                )}
                {formData.secondaryBackImage && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Back Image</p>
                    <img src={formData.secondaryBackImage} alt="Back" className="h-64 w-auto rounded border" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Section 4: Contact Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Section 4: Contact Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Mobile Number</p>
                <p className="font-medium">{formData.mobileNumber || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email Address</p>
                <p className="font-medium">{formData.emailAddress ? maskEmail(formData.emailAddress) : 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('alternativeContact', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Alternative Contact</p>
                <p className="font-medium">{formData.alternativeContact || 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 5: Address Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Section 5: Address Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold mb-3">Permanent Address</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Province</p>
                  <p className="font-medium">{formData.permanentProvince || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">District</p>
                  <p className="font-medium">{formData.permanentDistrict || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Municipality</p>
                  <p className="font-medium">{formData.permanentMunicipality || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Ward Number</p>
                  <p className="font-medium">{formData.permanentWard || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tole / Street</p>
                  <p className="font-medium">{formData.permanentTole || 'N/A'}</p>
                </div>
              </div>
            </div>
            {formData.sameAsPermanent === 'No' && (
              <div>
                <h4 className="font-semibold mb-3">Current Address</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className={getUpdatedFieldClasses('currentProvince', application.updatedFields)}>
                    <p className="text-sm text-muted-foreground">Province</p>
                    <p className="font-medium">{formData.currentProvince || 'N/A'}</p>
                  </div>
                  <div className={getUpdatedFieldClasses('currentDistrict', application.updatedFields)}>
                    <p className="text-sm text-muted-foreground">District</p>
                    <p className="font-medium">{formData.currentDistrict || 'N/A'}</p>
                  </div>
                  <div className={getUpdatedFieldClasses('currentMunicipality', application.updatedFields)}>
                    <p className="text-sm text-muted-foreground">Municipality</p>
                    <p className="font-medium">{formData.currentMunicipality || 'N/A'}</p>
                  </div>
                  <div className={getUpdatedFieldClasses('currentWard', application.updatedFields)}>
                    <p className="text-sm text-muted-foreground">Ward Number</p>
                    <p className="font-medium">{formData.currentWard || 'N/A'}</p>
                  </div>
                  <div className={getUpdatedFieldClasses('currentTole', application.updatedFields)}>
                    <p className="text-sm text-muted-foreground">Tole / Street</p>
                    <p className="font-medium">{formData.currentTole || 'N/A'}</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 6: Occupation & Income */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              Section 6: Occupation & Income Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className={getUpdatedFieldClasses('occupationCategory', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Occupation Category</p>
                <p className="font-medium">{formData.occupationCategory || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('organizationName', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Organization / Business Name</p>
                <p className="font-medium">{formData.organizationName || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('designation', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Designation / Nature of Work</p>
                <p className="font-medium">{formData.designation || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('sourceOfIncome', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Source of Income</p>
                <p className="font-medium">{formData.sourceOfIncome || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('annualIncome', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Annual Income</p>
                <p className="font-medium">{formData.annualIncome || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('monthlyTransactionVolume', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Monthly Transaction Volume</p>
                <p className="font-medium">{formData.monthlyTransactionVolume || 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 7: AML/CFT Declarations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Section 7: AML / CFT Declarations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className={getUpdatedFieldClasses('isPEP', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Politically Exposed Person (PEP)?</p>
                <p className="font-medium">{formData.isPEP || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('isPEPFamily', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Family Member of PEP?</p>
                <p className="font-medium">{formData.isPEPFamily || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('isBeneficialOwner', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Beneficial Owner?</p>
                <p className="font-medium">{formData.isBeneficialOwner || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('fatcaDeclaration', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">FATCA Declaration</p>
                <p className="font-medium">{formData.fatcaDeclaration || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('crsDeclaration', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">CRS Declaration</p>
                <p className="font-medium">{formData.crsDeclaration || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('criminalCaseDeclaration', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Criminal / Legal Case Declaration?</p>
                <p className="font-medium">{formData.criminalCaseDeclaration || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('countryOfResidence', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Country of Residence</p>
                <p className="font-medium">{formData.countryOfResidence || 'N/A'}</p>
              </div>
              <div className={getUpdatedFieldClasses('countryOfTaxResidency', application.updatedFields)}>
                <p className="text-sm text-muted-foreground">Country of Tax Residency</p>
                <p className="font-medium">{formData.countryOfTaxResidency || 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KIN Issued Applications - Verification Status View */}
        {application.status === 'KIN_ISSUED' ? (
          <>
            {/* Verification Status Overview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5" />
                  Verification Status
                </CardTitle>
                <CardDescription>KIN has been issued. Manage verification flags below.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Email Verification Status */}
                  <Card className="border-2">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Mail className="h-5 w-5" />
                          <span className="font-semibold">Email Verification</span>
                        </div>
                        {application.verificationStatus?.emailVerified ? (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Pending
                          </Badge>
                        )}
                      </div>
                      {application.verificationStatus?.emailVerifiedAt && (
                        <p className="text-xs text-muted-foreground mb-3">
                          Verified on: {formatDate(application.verificationStatus.emailVerifiedAt)}
                        </p>
                      )}
                      {!application.verificationStatus?.emailVerified && (
                        <Button
                          onClick={handleMarkEmailVerified}
                          disabled={isMarkingEmailVerified}
                          variant="outline"
                          size="sm"
                          className="w-full"
                        >
                          {isMarkingEmailVerified ? 'Marking...' : 'Mark as Verified'}
                        </Button>
                      )}
                    </CardContent>
                  </Card>

                  {/* NID Record Validation Status */}
                  <Card className="border-2">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Database className="h-5 w-5" />
                          <span className="font-semibold">NID Record Validation</span>
                        </div>
                        {application.verificationStatus?.nidRecordVerified ? (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Validated
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Pending
                          </Badge>
                        )}
                      </div>
                      {application.verificationStatus?.nidRecordVerifiedAt && (
                        <p className="text-xs text-muted-foreground mb-3">
                          Validated on: {formatDate(application.verificationStatus.nidRecordVerifiedAt)}
                        </p>
                      )}
                      {!application.verificationStatus?.nidRecordVerified && (
                        <div className="space-y-2">
                          <Button
                            onClick={handleValidateWithNid}
                            disabled={isValidatingNid || !formData.nidNumber || !formData.emailAddress || !formData.dobAD || !formData.mobileNumber}
                            variant="default"
                            size="sm"
                            className="w-full"
                          >
                            <Database className="h-3 w-3" />
                            {isValidatingNid ? 'Validating...' : 'Validate with NID Database'}
                          </Button>
                          <Button
                            onClick={handleMarkNidVerified}
                            disabled={isMarkingNidVerified}
                            variant="outline"
                            size="sm"
                            className="w-full"
                          >
                            {isMarkingNidVerified ? 'Marking...' : 'Mark as Validated'}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Show NID Validation Results if available */}
                {nidValidationResult && (
                  <Card>
                    <CardContent className="p-4">
                      {nidValidationResult.match ? (
                        <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                          <div className="flex items-center gap-2 text-success mb-2">
                            <CheckCircle className="h-4 w-4" />
                            <span className="font-medium">NID Validation: All Records Match</span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            The provided details match the records in the NID Database.
                          </p>
                          {nidValidationResult.nidMasked && (
                            <p className="text-xs text-muted-foreground mt-2">
                              Verified NID: {nidValidationResult.nidMasked}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                          <div className="flex items-center gap-2 text-destructive mb-2">
                            <XCircle className="h-4 w-4" />
                            <span className="font-medium">NID Validation: Mismatches Found</span>
                          </div>
                          <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                            {nidValidationResult.mismatches.map((mismatch, index) => (
                              <li key={index}>{mismatch}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            {/* OTP Verification Section - Only for non-KIN_ISSUED applications */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5" />
                  Email Verification (OTP)
                </CardTitle>
                <CardDescription>Verify customer email address by sending OTP</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!otpSent && !verified && (
                  <Button onClick={handleSendOtp} disabled={isSendingOtp}>
                    <Mail className="h-4 w-4" />
                    {isSendingOtp ? 'Sending...' : 'Send OTP to Customer Email'}
                  </Button>
                )}

                {otpSent && !verified && (
                  <div className="space-y-4">
                    <div>
                      <Label>Enter 6-digit OTP sent to {maskEmail(application.customerEmail)}</Label>
                      <div className="flex gap-2 mt-2">
                        <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                          <InputOTPGroup>
                            <InputOTPSlot index={0} />
                            <InputOTPSlot index={1} />
                            <InputOTPSlot index={2} />
                            <InputOTPSlot index={3} />
                            <InputOTPSlot index={4} />
                            <InputOTPSlot index={5} />
                          </InputOTPGroup>
                        </InputOTP>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={handleVerify} disabled={otp.length !== 6 || isVerifying}>
                        <CheckCircle className="h-4 w-4" />
                        {isVerifying ? 'Verifying...' : 'Verify OTP'}
                      </Button>
                      <Button variant="outline" onClick={handleSendOtp} disabled={isSendingOtp}>
                        <Mail className="h-4 w-4" />
                        Resend OTP
                      </Button>
                    </div>
                  </div>
                )}

                {verified && (
                  <div className="p-4 rounded-lg bg-success/10 border border-success/20">
                    <div className="flex items-center gap-2 text-success">
                      <CheckCircle className="h-5 w-5" />
                      <span className="font-medium">Email Verified Successfully</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Customer identity has been confirmed. You can now forward this application to the registry.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* NID Records Validation Section - Only for non-KIN_ISSUED applications */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Validate with NID Records
                </CardTitle>
                <CardDescription>
                  Verify NID, Email, Date of Birth, and Mobile Number against NID Database records
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Display the fields being validated */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">NID Number</p>
                    <p className="font-medium">{formData.nidNumber ? maskNid(formData.nidNumber) : 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email Address</p>
                    <p className="font-medium">{formData.emailAddress ? maskEmail(formData.emailAddress) : 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Date of Birth (A.D.)</p>
                    <p className="font-medium">{formData.dobAD || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Mobile Number</p>
                    <p className="font-medium">{formData.mobileNumber || 'N/A'}</p>
                  </div>
                </div>

                {!nidValidationResult && (
                  <Button 
                    onClick={handleValidateWithNid} 
                    disabled={isValidatingNid || !formData.nidNumber || !formData.emailAddress || !formData.dobAD || !formData.mobileNumber}
                    className="w-full"
                  >
                    <Database className="h-4 w-4" />
                    {isValidatingNid ? 'Validating...' : 'Validate with NID Database'}
                  </Button>
                )}

                {nidValidationResult && (
                  <div className="space-y-4">
                    {nidValidationResult.match ? (
                      <div className="p-4 rounded-lg bg-success/10 border border-success/20">
                        <div className="flex items-center gap-2 text-success mb-2">
                          <CheckCircle className="h-5 w-5" />
                          <span className="font-medium">All Records Match</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          The provided NID, Email, Date of Birth, and Mobile Number match the records in the NID Database.
                        </p>
                        {nidValidationResult.nidMasked && (
                          <p className="text-xs text-muted-foreground mt-2">
                            Verified NID: {nidValidationResult.nidMasked}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
                        <div className="flex items-center gap-2 text-destructive mb-2">
                          <XCircle className="h-5 w-5" />
                          <span className="font-medium">Validation Failed</span>
                        </div>
                        <p className="text-sm font-medium mb-2">The following mismatches were found:</p>
                        <ul className="list-disc list-inside space-y-1">
                          {nidValidationResult.mismatches.map((mismatch, index) => (
                            <li key={index} className="text-sm text-muted-foreground flex items-center gap-2">
                              <AlertCircle className="h-4 w-4 text-destructive" />
                              {mismatch}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    <Button 
                      variant="outline"
                      onClick={handleValidateWithNid} 
                      disabled={isValidatingNid}
                      className="w-full"
                    >
                      <Database className="h-4 w-4" />
                      {isValidatingNid ? 'Re-validating...' : 'Re-validate'}
                    </Button>
                  </div>
                )}

                {(!formData.nidNumber || !formData.emailAddress || !formData.dobAD || !formData.mobileNumber) && (
                  <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
                    <p className="text-sm text-warning-foreground flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      All required fields (NID, Email, Date of Birth, Mobile Number) must be present in the application to perform validation.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Forward to Registry - Only for verified, non-KIN_ISSUED applications (includes REJECTED which was reset to RE_VERIFIED) */}
            {(verified || application.status === 'REJECTED' || application.status === 'RE_VERIFIED') && application.status !== 'KIN_ISSUED' && (
              <Card>
                <CardHeader>
                  <CardTitle>Forward to CKYC Registry</CardTitle>
                  <CardDescription>
                    {application.status === 'REJECTED' 
                      ? 'Update details if needed, complete verifications, and forward again for KIN request.'
                      : 'Send verified application to registry for KIN generation'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    onClick={handleForward}
                    disabled={isForwarding}
                    className="w-full"
                    size="lg"
                  >
                    <Send className="h-4 w-4" />
                    {isForwarding ? 'Forwarding...' : 'Forward to CKYC Registry for KIN Generation'}
                  </Button>
                  {application.status === 'REJECTED' && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Note: Ensure OTP verification and NID validation are completed before forwarding.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </PortalLayout>
  );
}
