import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  FileText, 
  Clock,
  Save,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useAuth } from '@/auth/AuthContext';
import { applicationApi } from '@/api/endpoints';
import { useToast } from '@/hooks/use-toast';
import { NEPAL_PROVINCES, getDistrictsForProvince, getMunicipalitiesForDistrict } from '@/utils/nepalData';

// Update KYC schema - only editable fields
const updateKycSchema = z.object({
  // Section 4: Contact Details - Only Alternative Number allowed
  alternativeContact: z.string().optional(),

  // Section 5: Address Details - Only Current Address allowed (if different from permanent)
  sameAsPermanent: z.enum(['Yes', 'No']).optional(),
  currentProvince: z.string().optional(),
  currentDistrict: z.string().optional(),
  currentMunicipality: z.string().optional(),
  currentWard: z.string().optional(),
  currentTole: z.string().optional(),

  // Section 6: Occupation & Income
  occupationCategory: z.enum(['Service', 'Business', 'Agriculture', 'Student', 'Foreign Employment', 'Retired', 'Others']).optional(),
  organizationName: z.string().optional(),
  designation: z.string().optional(),
  sourceOfIncome: z.string().optional(),
  annualIncome: z.string().optional(),
  monthlyTransactionVolume: z.string().optional(),

  // Section 7: AML/CFT Declarations
  isPEP: z.enum(['Yes', 'No']).optional(),
  isPEPFamily: z.enum(['Yes', 'No']).optional(),
  isBeneficialOwner: z.enum(['Yes', 'No']).optional(),
  fatcaDeclaration: z.enum(['Yes', 'No']).optional(),
  crsDeclaration: z.enum(['Yes', 'No']).optional(),
  criminalCaseDeclaration: z.enum(['Yes', 'No']).optional(),
  countryOfResidence: z.string().optional(),
  countryOfTaxResidency: z.string().optional(),
});

type UpdateKycFormData = z.infer<typeof updateKycSchema>;

// Dynamic nav items based on KIN status
const getNavItems = (hasKinIssued: boolean) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

export default function UpdateKYC() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasKinIssued, setHasKinIssued] = useState(false);
  const [currentProvince, setCurrentProvince] = useState<string>('');
  const [currentDistrict, setCurrentDistrict] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
    reset,
  } = useForm<UpdateKycFormData>({
    resolver: zodResolver(updateKycSchema),
    defaultValues: {
      sameAsPermanent: 'Yes',
    },
  });

  const sameAsPermanent = watch('sameAsPermanent');

  useEffect(() => {
    fetchKycData();
  }, []);

  const fetchKycData = async () => {
    try {
      setIsLoading(true);
      const response = await applicationApi.getMyApplications();
      const applications = response.data || [];
      
      // Check if customer has any application with KIN_ISSUED status
      const hasKin = applications.some((app: any) => app.status === 'KIN_ISSUED');
      if (!hasKin) {
        toast({
          title: 'Access Denied',
          description: 'KYC update is only available for customers with KIN issued.',
          variant: 'destructive',
        });
        navigate('/customer/dashboard');
        return;
      }
      setHasKinIssued(true);

      // Get the KIN_ISSUED application
      const kinApp = applications.find((app: any) => app.status === 'KIN_ISSUED') || applications[0];
      
      if (kinApp) {
        // Fetch full application data
        const appData = await applicationApi.getById(kinApp.id);
        const formData = appData.data?.formData;
        
        if (formData && typeof formData === 'object') {
          // Set only editable fields
          if (formData.alternativeContact) setValue('alternativeContact', formData.alternativeContact);
          if (formData.sameAsPermanent) setValue('sameAsPermanent', formData.sameAsPermanent);
          if (formData.currentProvince) {
            setValue('currentProvince', formData.currentProvince);
            setCurrentProvince(formData.currentProvince);
          }
          if (formData.currentDistrict) {
            setValue('currentDistrict', formData.currentDistrict);
            setCurrentDistrict(formData.currentDistrict);
          }
          if (formData.currentMunicipality) setValue('currentMunicipality', formData.currentMunicipality);
          if (formData.currentWard) setValue('currentWard', formData.currentWard);
          if (formData.currentTole) setValue('currentTole', formData.currentTole);
          if (formData.occupationCategory) setValue('occupationCategory', formData.occupationCategory);
          if (formData.organizationName) setValue('organizationName', formData.organizationName);
          if (formData.designation) setValue('designation', formData.designation);
          if (formData.sourceOfIncome) setValue('sourceOfIncome', formData.sourceOfIncome);
          if (formData.annualIncome) setValue('annualIncome', formData.annualIncome);
          if (formData.monthlyTransactionVolume) setValue('monthlyTransactionVolume', formData.monthlyTransactionVolume);
          if (formData.isPEP) setValue('isPEP', formData.isPEP);
          if (formData.isPEPFamily) setValue('isPEPFamily', formData.isPEPFamily);
          if (formData.isBeneficialOwner) setValue('isBeneficialOwner', formData.isBeneficialOwner);
          if (formData.fatcaDeclaration) setValue('fatcaDeclaration', formData.fatcaDeclaration);
          if (formData.crsDeclaration) setValue('crsDeclaration', formData.crsDeclaration);
          if (formData.criminalCaseDeclaration) setValue('criminalCaseDeclaration', formData.criminalCaseDeclaration);
          if (formData.countryOfResidence) setValue('countryOfResidence', formData.countryOfResidence);
          if (formData.countryOfTaxResidency) setValue('countryOfTaxResidency', formData.countryOfTaxResidency);
        }
      }
    } catch (error: any) {
      console.error('Failed to fetch KYC data:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch KYC data',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: UpdateKycFormData) => {
    try {
      setIsSaving(true);

      // Get current application
      const response = await applicationApi.getMyApplications();
      const applications = response.data || [];
      const kinApp = applications.find((app: any) => app.status === 'KIN_ISSUED') || applications[0];

      if (!kinApp) {
        toast({
          title: 'Error',
          description: 'Application not found',
          variant: 'destructive',
        });
        return;
      }

      // Get existing form data
      const appData = await applicationApi.getById(kinApp.id);
      const existingFormData = appData.data?.formData || {};

      // Merge with updated fields
      const updatedFormData = {
        ...existingFormData,
        ...data,
      };

      // Call update API
      await applicationApi.updateKyc(kinApp.id, { formData: updatedFormData });

      toast({
        title: 'Success',
        description: 'KYC information updated successfully. Notifications have been sent to Reporting Entity, BFI, and CKYC Registry.',
      });

      navigate('/customer/dashboard');
    } catch (error: any) {
      console.error('Failed to update KYC:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update KYC information',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const navItems = getNavItems(hasKinIssued);

  if (isLoading) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading KYC data...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/customer/dashboard')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>

        <div>
          <h1 className="text-2xl font-bold">Update KYC Information</h1>
          <p className="text-muted-foreground">Update your KYC details after KIN has been issued</p>
        </div>

        <Card className="border-warning/20 bg-warning/5">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-warning mt-0.5" />
              <div className="flex-1">
                <h3 className="font-medium mb-2">Restricted Sections</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  The following sections cannot be updated:
                </p>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Personal Details</li>
                  <li>Primary Identification Document</li>
                  <li>Secondary Identification Document</li>
                  <li>Contact Details (except Alternative Number)</li>
                  <li>Permanent Address</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Section 4: Contact Details - Only Alternative Number */}
          <Card>
            <CardHeader>
              <CardTitle>Section 4: Contact Details (Partial Update)</CardTitle>
              <CardDescription>Only alternative contact number can be updated</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="alternativeContact">Alternative Contact Number (Optional)</Label>
                <Input id="alternativeContact" {...register('alternativeContact')} />
              </div>
            </CardContent>
          </Card>

          {/* Section 5: Address Details - Only Current Address */}
          <Card>
            <CardHeader>
              <CardTitle>Section 5: Address Details (Partial Update)</CardTitle>
              <CardDescription>Only current address can be updated (permanent address is restricted)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 mb-4">
                <Label>Same as Permanent Address?</Label>
                <Controller
                  name="sameAsPermanent"
                  control={control}
                  render={({ field }) => (
                    <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="Yes" id="same-yes" />
                        <Label htmlFor="same-yes">Yes</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="No" id="same-no" />
                        <Label htmlFor="same-no">No</Label>
                      </div>
                    </RadioGroup>
                  )}
                />
              </div>

              {sameAsPermanent === 'No' && (
                <div>
                  <h4 className="font-semibold mb-4">Current Address</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Province</Label>
                      <Controller
                        name="currentProvince"
                        control={control}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={(value) => {
                            field.onChange(value);
                            setCurrentProvince(value);
                            setValue('currentDistrict', '');
                          }}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select province" />
                            </SelectTrigger>
                            <SelectContent>
                              {NEPAL_PROVINCES.map((province) => (
                                <SelectItem key={province} value={province}>{province}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>District</Label>
                      <Controller
                        name="currentDistrict"
                        control={control}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={(value) => {
                            field.onChange(value);
                            setCurrentDistrict(value);
                            setValue('currentMunicipality', '');
                          }} disabled={!currentProvince}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select district" />
                            </SelectTrigger>
                            <SelectContent>
                              {getDistrictsForProvince(currentProvince).map((district) => (
                                <SelectItem key={district} value={district}>{district}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Municipality / Rural Municipality</Label>
                      <Controller
                        name="currentMunicipality"
                        control={control}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange} disabled={!currentDistrict}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select municipality" />
                            </SelectTrigger>
                            <SelectContent>
                              {getMunicipalitiesForDistrict(currentDistrict).map((municipality) => (
                                <SelectItem key={municipality} value={municipality}>{municipality}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="currentWard">Ward Number</Label>
                      <Input id="currentWard" {...register('currentWard')} />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="currentTole">Tole / Street</Label>
                      <Input id="currentTole" {...register('currentTole')} />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 6: Occupation & Income Details */}
          <Card>
            <CardHeader>
              <CardTitle>Section 6: Occupation & Income Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Occupation Category</Label>
                <Controller
                  name="occupationCategory"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select occupation category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Service">Service</SelectItem>
                        <SelectItem value="Business">Business</SelectItem>
                        <SelectItem value="Agriculture">Agriculture</SelectItem>
                        <SelectItem value="Student">Student</SelectItem>
                        <SelectItem value="Foreign Employment">Foreign Employment</SelectItem>
                        <SelectItem value="Retired">Retired</SelectItem>
                        <SelectItem value="Others">Others</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="organizationName">Organization / Business Name</Label>
                  <Input id="organizationName" {...register('organizationName')} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="designation">Designation / Nature of Work</Label>
                  <Input id="designation" {...register('designation')} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sourceOfIncome">Source of Income</Label>
                <Input id="sourceOfIncome" {...register('sourceOfIncome')} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="annualIncome">Estimated Annual Income (NRB Slabs)</Label>
                  <Input id="annualIncome" {...register('annualIncome')} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="monthlyTransactionVolume">Expected Monthly Transaction Volume</Label>
                  <Input id="monthlyTransactionVolume" {...register('monthlyTransactionVolume')} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 7: AML / CFT Declarations */}
          <Card>
            <CardHeader>
              <CardTitle>Section 7: AML / CFT Declarations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Politically Exposed Person (PEP)?</Label>
                  <Controller
                    name="isPEP"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="pep-yes" />
                          <Label htmlFor="pep-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="pep-no" />
                          <Label htmlFor="pep-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Family Member of PEP?</Label>
                  <Controller
                    name="isPEPFamily"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="pep-family-yes" />
                          <Label htmlFor="pep-family-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="pep-family-no" />
                          <Label htmlFor="pep-family-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Beneficial Owner?</Label>
                  <Controller
                    name="isBeneficialOwner"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="beneficial-yes" />
                          <Label htmlFor="beneficial-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="beneficial-no" />
                          <Label htmlFor="beneficial-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label>FATCA Declaration</Label>
                  <Controller
                    name="fatcaDeclaration"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="fatca-yes" />
                          <Label htmlFor="fatca-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="fatca-no" />
                          <Label htmlFor="fatca-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label>CRS Declaration</Label>
                  <Controller
                    name="crsDeclaration"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="crs-yes" />
                          <Label htmlFor="crs-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="crs-no" />
                          <Label htmlFor="crs-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Any Criminal / Legal Case Declaration?</Label>
                  <Controller
                    name="criminalCaseDeclaration"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Yes" id="criminal-yes" />
                          <Label htmlFor="criminal-yes">Yes</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="No" id="criminal-no" />
                          <Label htmlFor="criminal-no">No</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="countryOfResidence">Country of Residence</Label>
                  <Input id="countryOfResidence" {...register('countryOfResidence')} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="countryOfTaxResidency">Country of Tax Residency</Label>
                  <Input id="countryOfTaxResidency" {...register('countryOfTaxResidency')} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/customer/dashboard')}
              className="sm:flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="sm:flex-1"
            >
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? 'Saving...' : 'Save Updates'}
            </Button>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
}