import { useState, useEffect } from 'react';
import { Search, User, MapPin, Calendar, FileText, CheckCircle, XCircle, Clock, Save, BookOpen, Mail } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { bfiApi } from '@/api/endpoints';
import { formatDate, maskEmail } from '@/utils/masking';

const navItems = [
  { label: 'KIN Lookup', href: '/bfi/verify', icon: Search },
  { label: 'Check Activity Logs', href: '/bfi/activity-logs', icon: Clock },
];

interface KYCVerificationResult {
  kin: string;
  status: string;
  verifiedAt: string | null;
  customerEmail?: string | null;
  customer: {
    fullName: string | null;
    nidMasked: string | null;
    dob: string | null;
    address: string | null;
  };
  application?: {
    id: string;
    status: string;
    reportingEntityEmail: string | null;
    formData: any;
  };
}

interface SavedKycRecord {
  id: string;
  kin: string;
  kycData: KYCVerificationResult;
  createdAt: string;
  updatedAt: string;
}

export default function BFIVerify() {
  const [activeView, setActiveView] = useState<'search' | 'saved'>('search');
  const [kin, setKin] = useState('');
  const [result, setResult] = useState<KYCVerificationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isOtpOpen, setIsOtpOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedKycs, setSavedKycs] = useState<SavedKycRecord[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [selectedSavedKyc, setSelectedSavedKyc] = useState<SavedKycRecord | null>(null);
  const { toast } = useToast();

  // Fetch saved KYC details when switching to saved view
  useEffect(() => {
    if (activeView === 'saved') {
      fetchSavedKycs();
    }
  }, [activeView]);

  const resetOtpState = () => {
    setOtp('');
    setIsOtpOpen(false);
    setIsSendingOtp(false);
    setIsVerifyingOtp(false);
  };

  const fetchSavedKycs = async () => {
    setIsLoadingSaved(true);
    try {
      const response = await bfiApi.getSavedKyc();
      setSavedKycs(response.data);
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to fetch saved KYC details';
      toast({
        title: 'Failed to Load',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoadingSaved(false);
    }
  };

  const handleVerify = async () => {
    if (!kin.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a KIN number',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await bfiApi.verifyKin(kin.trim().toUpperCase());
      setResult(response.data);
      setIsSaved(false); // Reset saved status when new search is performed
      resetOtpState();
      toast({
        title: 'KYC Details Retrieved',
        description: 'Customer KYC information retrieved successfully.',
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to verify KIN';
      setError(errorMessage);
      setResult(null);
      setIsSaved(false);
      resetOtpState();
      toast({
        title: 'Verification Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendSaveOtp = async () => {
    if (!result) return;

    setIsSendingOtp(true);
    try {
      await bfiApi.sendSaveKycOtp({ kin: result.kin });
      setIsOtpOpen(true);
      toast({
        title: 'OTP Sent',
        description: 'A verification code has been sent to the customer email.',
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to send OTP';
      toast({
        title: 'OTP Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleConfirmSaveKyc = async () => {
    if (!result || otp.length !== 6) return;

    setIsSaving(true);
    setIsVerifyingOtp(true);
    try {
      await bfiApi.saveKycDetails({
        kin: result.kin,
        otp,
        kycData: {
          customer: result.customer,
          application: result.application,
          status: result.status,
          verifiedAt: result.verifiedAt,
        },
      });
      setIsSaved(true);
      setIsOtpOpen(false);
      setOtp('');
      // Refresh saved list if we're on saved view
      if (activeView === 'saved') {
        fetchSavedKycs();
      }
      toast({
        title: 'KYC Details Saved',
        description: 'KYC details have been saved successfully for your account.',
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to save KYC details';
      toast({
        title: 'Save Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
      setIsVerifyingOtp(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleVerify();
    }
  };

  // Helper function to render KYC details (reused for both search results and saved records)
  const renderKycDetails = (kycResult: KYCVerificationResult, isFromSaved = false) => {
    return (
      <div className="space-y-6">
        {/* Save KYC Details Button - only show in search view */}
        {!isFromSaved && (
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {isSaved ? 'KYC details have been saved for your account.' : 'Save these KYC details for future reference?'}
                  </p>
                </div>
                <Button 
                  onClick={handleSendSaveOtp} 
                  disabled={isSendingOtp || isSaved}
                  variant={isSaved ? "outline" : "default"}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {isSendingOtp ? 'Sending OTP...' : isSaved ? 'Saved' : 'Save KYC Details'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* KIN Status Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-success" />
                KIN Verification Result
              </CardTitle>
              <Badge variant={kycResult.status === 'APPROVED' ? 'success' : 'default'}>
                {kycResult.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">KIN Number</p>
                <p className="font-mono font-bold text-lg">{kycResult.kin}</p>
              </div>
              {kycResult.verifiedAt && (
                <div>
                  <p className="text-sm text-muted-foreground">Verified At</p>
                  <p className="font-medium">{formatDate(kycResult.verifiedAt)}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Customer Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Customer Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <User className="h-3 w-3" />
                  Full Name
                </p>
                <p className="font-medium mt-1">{kycResult.customer.fullName || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Date of Birth
                </p>
                <p className="font-medium mt-1">{kycResult.customer.dob || 'N/A'}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Address
                </p>
                <p className="font-medium mt-1">{kycResult.customer.address || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <FileText className="h-3 w-3" />
                  NID (Masked)
                </p>
                <p className="font-mono font-medium mt-1">{kycResult.customer.nidMasked || 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Additional Application Details */}
        {kycResult.application && kycResult.application.formData && (
          <div className="space-y-4">
            {/* Contact & Personal Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Additional KYC Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {kycResult.application.formData.mobileNumber && (
                    <div>
                      <p className="text-sm text-muted-foreground">Mobile Number</p>
                      <p className="font-medium">{kycResult.application.formData.mobileNumber}</p>
                    </div>
                  )}
                  {kycResult.application.formData.emailAddress && (
                    <div>
                      <p className="text-sm text-muted-foreground">Email Address</p>
                      <p className="font-medium">{maskEmail(kycResult.application.formData.emailAddress)}</p>
                    </div>
                  )}
                  {kycResult.application.formData.gender && (
                    <div>
                      <p className="text-sm text-muted-foreground">Gender</p>
                      <p className="font-medium">{kycResult.application.formData.gender}</p>
                    </div>
                  )}
                  {kycResult.application.formData.maritalStatus && (
                    <div>
                      <p className="text-sm text-muted-foreground">Marital Status</p>
                      <p className="font-medium">{kycResult.application.formData.maritalStatus}</p>
                    </div>
                  )}
                  {(kycResult.application.formData.fathersName || kycResult.application.formData.mothersName) && (
                    <>
                      {kycResult.application.formData.fathersName && (
                        <div>
                          <p className="text-sm text-muted-foreground">Father's Name</p>
                          <p className="font-medium">{kycResult.application.formData.fathersName}</p>
                        </div>
                      )}
                      {kycResult.application.formData.mothersName && (
                        <div>
                          <p className="text-sm text-muted-foreground">Mother's Name</p>
                          <p className="font-medium">{kycResult.application.formData.mothersName}</p>
                        </div>
                      )}
                    </>
                  )}
                  {kycResult.application.formData.spouseName && (
                    <div>
                      <p className="text-sm text-muted-foreground">Spouse's Name</p>
                      <p className="font-medium">{kycResult.application.formData.spouseName}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Address Details */}
            {(kycResult.application.formData.permanentProvince || kycResult.application.formData.currentProvince) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="h-5 w-5" />
                    Address Details
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {kycResult.application.formData.permanentProvince && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Permanent Address</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Province</p>
                            <p className="font-medium">{kycResult.application.formData.permanentProvince}</p>
                          </div>
                          {kycResult.application.formData.permanentDistrict && (
                            <div>
                              <p className="text-xs text-muted-foreground">District</p>
                              <p className="font-medium">{kycResult.application.formData.permanentDistrict}</p>
                            </div>
                          )}
                          {kycResult.application.formData.permanentMunicipality && (
                            <div>
                              <p className="text-xs text-muted-foreground">Municipality</p>
                              <p className="font-medium">{kycResult.application.formData.permanentMunicipality}</p>
                            </div>
                          )}
                          {kycResult.application.formData.permanentWard && (
                            <div>
                              <p className="text-xs text-muted-foreground">Ward</p>
                              <p className="font-medium">{kycResult.application.formData.permanentWard}</p>
                            </div>
                          )}
                          {kycResult.application.formData.permanentTole && (
                            <div className="md:col-span-2">
                              <p className="text-xs text-muted-foreground">Street/Tole</p>
                              <p className="font-medium">{kycResult.application.formData.permanentTole}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {kycResult.application.formData.currentProvince && kycResult.application.formData.sameAsPermanent !== 'Yes' && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Current Address</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Province</p>
                            <p className="font-medium">{kycResult.application.formData.currentProvince}</p>
                          </div>
                          {kycResult.application.formData.currentDistrict && (
                            <div>
                              <p className="text-xs text-muted-foreground">District</p>
                              <p className="font-medium">{kycResult.application.formData.currentDistrict}</p>
                            </div>
                          )}
                          {kycResult.application.formData.currentMunicipality && (
                            <div>
                              <p className="text-xs text-muted-foreground">Municipality</p>
                              <p className="font-medium">{kycResult.application.formData.currentMunicipality}</p>
                            </div>
                          )}
                          {kycResult.application.formData.currentWard && (
                            <div>
                              <p className="text-xs text-muted-foreground">Ward</p>
                              <p className="font-medium">{kycResult.application.formData.currentWard}</p>
                            </div>
                          )}
                          {kycResult.application.formData.currentTole && (
                            <div className="md:col-span-2">
                              <p className="text-xs text-muted-foreground">Street/Tole</p>
                              <p className="font-medium">{kycResult.application.formData.currentTole}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Occupation & Income */}
            {(kycResult.application.formData.occupationCategory || kycResult.application.formData.organizationName) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Occupation & Income
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {kycResult.application.formData.occupationCategory && (
                      <div>
                        <p className="text-sm text-muted-foreground">Occupation Category</p>
                        <p className="font-medium">{kycResult.application.formData.occupationCategory}</p>
                      </div>
                    )}
                    {kycResult.application.formData.organizationName && (
                      <div>
                        <p className="text-sm text-muted-foreground">Organization Name</p>
                        <p className="font-medium">{kycResult.application.formData.organizationName}</p>
                      </div>
                    )}
                    {kycResult.application.formData.designation && (
                      <div>
                        <p className="text-sm text-muted-foreground">Designation</p>
                        <p className="font-medium">{kycResult.application.formData.designation}</p>
                      </div>
                    )}
                    {kycResult.application.formData.sourceOfIncome && (
                      <div>
                        <p className="text-sm text-muted-foreground">Source of Income</p>
                        <p className="font-medium">{kycResult.application.formData.sourceOfIncome}</p>
                      </div>
                    )}
                    {kycResult.application.formData.annualIncome && (
                      <div>
                        <p className="text-sm text-muted-foreground">Annual Income</p>
                        <p className="font-medium">{kycResult.application.formData.annualIncome}</p>
                      </div>
                    )}
                    {kycResult.application.formData.monthlyTransactionVolume && (
                      <div>
                        <p className="text-sm text-muted-foreground">Monthly Transaction Volume</p>
                        <p className="font-medium">{kycResult.application.formData.monthlyTransactionVolume}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Secondary Identification */}
            {kycResult.application.formData.secondaryDocType && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Secondary Identification
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Document Type</p>
                      <p className="font-medium">{kycResult.application.formData.secondaryDocType}</p>
                    </div>
                    {kycResult.application.formData.secondaryDocNumber && (
                      <div>
                        <p className="text-sm text-muted-foreground">Document Number</p>
                        <p className="font-medium">{kycResult.application.formData.secondaryDocNumber}</p>
                      </div>
                    )}
                    {kycResult.application.formData.secondaryIssuingDistrict && (
                      <div>
                        <p className="text-sm text-muted-foreground">Issuing District</p>
                        <p className="font-medium">{kycResult.application.formData.secondaryIssuingDistrict}</p>
                      </div>
                    )}
                    {kycResult.application.formData.secondaryIssueDate && (
                      <div>
                        <p className="text-sm text-muted-foreground">Issue Date</p>
                        <p className="font-medium">{kycResult.application.formData.secondaryIssueDate}</p>
                      </div>
                    )}
                    {kycResult.application.formData.secondaryExpiryDate && (
                      <div>
                        <p className="text-sm text-muted-foreground">Expiry Date</p>
                        <p className="font-medium">{kycResult.application.formData.secondaryExpiryDate}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Reporting Entity */}
            {kycResult.application.reportingEntityEmail && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Verification Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div>
                    <p className="text-sm text-muted-foreground">Reporting Entity</p>
                    <p className="font-medium">{kycResult.application.reportingEntityEmail}</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <PortalLayout role="BFI" navItems={navItems}>
      <div className="flex gap-6 animate-fade-in">
        {/* Left Sidebar Navigation */}
        <div className="w-64 flex-shrink-0">
          <Card>
            <CardContent className="p-2">
              <div className="space-y-1">
                <Button
                  variant={activeView === 'search' ? 'default' : 'ghost'}
                  className="w-full justify-start"
                  onClick={() => {
                    setActiveView('search');
                    setSelectedSavedKyc(null);
                  }}
                >
                  <Search className="h-4 w-4 mr-2" />
                  Search KIN
                </Button>
                <Button
                  variant={activeView === 'saved' ? 'default' : 'ghost'}
                  className="w-full justify-start"
                  onClick={() => {
                    setActiveView('saved');
                    setResult(null);
                  }}
                >
                  <BookOpen className="h-4 w-4 mr-2" />
                  Saved KYC Details
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0">
          {activeView === 'search' ? (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold">KIN Lookup</h1>

              <Card>
                <CardHeader>
                  <CardTitle>Enter KIN Number</CardTitle>
                  <CardDescription>Enter a KIN number to retrieve customer KYC information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input 
                      placeholder="CKYC-2026-XXXXXX" 
                      value={kin} 
                      onChange={e => setKin(e.target.value)}
                      onKeyPress={handleKeyPress}
                      disabled={isLoading}
                      className="uppercase"
                    />
                    <Button onClick={handleVerify} disabled={isLoading || !kin.trim()}>
                      <Search className="h-4 w-4 mr-2" />
                      {isLoading ? 'Searching...' : 'Search'}
                    </Button>
                  </div>
                  {error && (
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                      <p className="text-sm text-destructive">{error}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {result && renderKycDetails(result, false)}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">Saved KYC Details</h1>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchSavedKycs}
                  disabled={isLoadingSaved}
                >
                  <Search className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </div>

              {isLoadingSaved ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">Loading saved KYC details...</p>
                  </CardContent>
                </Card>
              ) : savedKycs.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-lg font-medium mb-2">No Saved KYC Details</p>
                    <p className="text-muted-foreground">Search for a KIN and save its details to view them here.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {savedKycs.map((savedKyc) => (
                    <Card 
                      key={savedKyc.id}
                      className={`cursor-pointer transition-all hover:shadow-md ${
                        selectedSavedKyc?.id === savedKyc.id ? 'ring-2 ring-primary' : ''
                      }`}
                      onClick={() => setSelectedSavedKyc(savedKyc)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-mono font-bold text-lg">{savedKyc.kin}</p>
                            <p className="text-sm text-muted-foreground">
                              {savedKyc.kycData.customer.fullName || 'N/A'}
                            </p>
                          </div>
                          <Badge variant={savedKyc.kycData.status === 'APPROVED' ? 'success' : 'default'}>
                            {savedKyc.kycData.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-3">
                          <span>Saved: {formatDate(savedKyc.createdAt)}</span>
                          {savedKyc.updatedAt !== savedKyc.createdAt && (
                            <span>Updated: {formatDate(savedKyc.updatedAt)}</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Display selected saved KYC details */}
              {selectedSavedKyc && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold">KYC Details</h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedSavedKyc(null)}
                    >
                      Close
                    </Button>
                  </div>
                  {renderKycDetails(selectedSavedKyc.kycData, true)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <Dialog open={isOtpOpen} onOpenChange={(open) => setIsOtpOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify customer email</DialogTitle>
            <DialogDescription>
              Enter the 6-digit OTP sent to the customer email to save KYC details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>
                OTP sent to {result?.customerEmail ? maskEmail(result.customerEmail) : 'customer email'}
              </Label>
              <div className="flex justify-center">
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
              <Button
                variant="outline"
                onClick={handleSendSaveOtp}
                disabled={isSendingOtp}
                className="flex-1"
              >
                <Mail className="h-4 w-4 mr-2" />
                {isSendingOtp ? 'Sending...' : 'Resend OTP'}
              </Button>
              <Button
                onClick={handleConfirmSaveKyc}
                disabled={otp.length !== 6 || isSaving || isVerifyingOtp}
                className="flex-1"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                {isSaving || isVerifyingOtp ? 'Verifying...' : 'Verify & Save'}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsOtpOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PortalLayout>
  );
}
