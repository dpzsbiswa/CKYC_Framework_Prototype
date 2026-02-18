import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FileText, Plus, Clock, Save, Send, CheckCircle } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { ReportingEntity } from '@/types';
import { applicationApi } from '@/api/endpoints';

const applicationSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(100),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  phone: z.string().regex(/^[0-9]{10}$/, 'Phone must be 10 digits'),
  address: z.string().min(5, 'Address is required').max(200),
  nid: z.string().min(10, 'NID must be at least 10 characters').max(20),
  reportingEntityId: z.string().min(1, 'Please select a reporting entity'),
  appointmentDate: z.string().min(1, 'Please select an appointment date'),
});

type ApplicationFormData = z.infer<typeof applicationSchema>;

// Dynamic nav items based on KIN status and pending applications
const getNavItems = (hasKinIssued: boolean, hasPendingApplication: boolean = false) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  ...(hasKinIssued || hasPendingApplication ? [] : [{ label: 'New Application', href: '/customer/application/new', icon: Plus }]),
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

// Mock reporting entities
const mockReportingEntities: ReportingEntity[] = [
  { id: 'RE-001', name: 'Sample Bank Ltd.', address: 'Kathmandu, Nepal' },
  { id: 'RE-002', name: 'Nepal Finance Co.', address: 'Pokhara, Nepal' },
  { id: 'RE-003', name: 'Himalayan Savings', address: 'Lalitpur, Nepal' },
];

export default function ApplicationForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nidValue, setNidValue] = useState('');
  const [reportingEntities] = useState<ReportingEntity[]>(mockReportingEntities);
  const [hasKinIssued, setHasKinIssued] = useState(false);
  const [hasPendingApplication, setHasPendingApplication] = useState(false);
  const [isCheckingKin, setIsCheckingKin] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    checkKinStatus();
  }, []);

  const checkKinStatus = async () => {
    try {
      setIsCheckingKin(true);
      const response = await applicationApi.getMyApplications();
      const applications = response.data || [];
      const hasKin = applications.some((app: any) => app.status === 'KIN_ISSUED');
      setHasKinIssued(hasKin);
      
      // Disable creating a new application once any application is started
      const hasStartedApplication = applications.length > 0;
      setHasPendingApplication(hasStartedApplication);
      
      if (hasKin) {
        toast({
          title: 'Cannot Create New Application',
          description: 'A KIN has already been issued for your account. You cannot create additional applications.',
          variant: 'destructive',
        });
        navigate('/customer/dashboard');
      } else if (hasStartedApplication) {
        const editableApp =
          applications.find((app: any) => app.status === 'REJECTED_BY_RE') ||
          applications.find((app: any) => app.status === 'REJECTED') ||
          applications.find((app: any) => app.status === 'DRAFT');
        toast({
          title: 'Cannot Create New Application',
          description: 'You have already started an application. Please edit/resubmit the same application.',
          variant: 'destructive',
        });
        if (editableApp?.id) {
          navigate(`/customer/application/${editableApp.id}/edit`);
        } else {
          navigate('/customer/status');
        }
      }
    } catch (error) {
      console.error('Failed to check KIN status:', error);
    } finally {
      setIsCheckingKin(false);
    }
  };

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<ApplicationFormData>({
    resolver: zodResolver(applicationSchema),
  });

  const selectedRE = watch('reportingEntityId');
  const navItems = getNavItems(hasKinIssued, hasPendingApplication);

  // Get min date for appointment (today - allows same day appointments)
  const today = new Date();
  const minDate = today.toISOString().split('T')[0];

  // Show loading state while checking KIN status
  if (isCheckingKin) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Checking application status...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  // Prevent rendering form if KIN is issued or if there's a pending application
  if (hasKinIssued || hasPendingApplication) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
          <Card>
            <CardContent className="py-12 text-center">
              <div className="p-4 rounded-lg bg-success/10 border border-success/20 mb-4">
                <div className="flex items-center justify-center gap-2 text-success mb-2">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-medium">KIN Already Issued</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {hasKinIssued 
                    ? 'A KIN has already been issued for your account. You cannot create new applications.'
                    : 'You have a pending application. Please complete it before creating a new one.'}
                </p>
              </div>
              <Button onClick={() => navigate('/customer/dashboard')} variant="outline">
                <FileText className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  const formatNid = (value: string): string => {
    // Remove all non-digit characters
    const digits = value.replace(/\D/g, '');
    // Limit to 10 digits for xxx-xxx-xxxx format
    const limited = digits.slice(0, 10);
    
    // Format as xxx-xxx-xxxx
    if (limited.length <= 3) {
      return limited;
    } else if (limited.length <= 6) {
      return `${limited.slice(0, 3)}-${limited.slice(3)}`;
    } else {
      return `${limited.slice(0, 3)}-${limited.slice(3, 6)}-${limited.slice(6)}`;
    }
  };

  const handleNidChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Get the raw value from input (may contain hyphens)
    const inputValue = e.target.value;
    // Extract only digits for storage
    const digitsOnly = inputValue.replace(/\D/g, '').slice(0, 10);
    // Format with hyphens for display
    const formatted = formatNid(inputValue);
    
    setNidValue(formatted);
    // Store the raw numeric value (without hyphens) in the form
    setValue('nid', digitsOnly);
  };

  const onSaveDraft = async () => {
    setIsSaving(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast({
        title: 'Draft saved',
        description: 'Your application has been saved as a draft.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save draft. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const onSubmit = async (data: ApplicationFormData) => {
    setIsLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      toast({
        title: 'Application submitted!',
        description: 'Your CKYC application has been submitted successfully.',
      });
      navigate('/customer/application/APP-NEW/upload');
    } catch (error: any) {
      const errorMessage = error.message || 'An error occurred';
      
      if (errorMessage.includes('Double entry')) {
        toast({
          title: 'Duplicate Application',
          description: 'You already have an active application in progress.',
          variant: 'destructive',
        });
      } else if (errorMessage.includes('NID already exists')) {
        toast({
          title: 'NID Already Registered',
          description: 'This NID is already registered in our system.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Submission failed',
          description: errorMessage,
          variant: 'destructive',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">New CKYC Application</h1>
          <p className="text-muted-foreground">Fill in your details to submit your KYC application</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Enter your personal details as per official documents</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name *</Label>
                  <Input
                    id="fullName"
                    placeholder="Enter your full name"
                    {...register('fullName')}
                    className={errors.fullName ? 'border-destructive' : ''}
                  />
                  {errors.fullName && (
                    <p className="text-sm text-destructive">{errors.fullName.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    {...register('dateOfBirth')}
                    className={errors.dateOfBirth ? 'border-destructive' : ''}
                  />
                  {errors.dateOfBirth && (
                    <p className="text-sm text-destructive">{errors.dateOfBirth.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    placeholder="9801234567"
                    {...register('phone')}
                    className={errors.phone ? 'border-destructive' : ''}
                  />
                  {errors.phone && (
                    <p className="text-sm text-destructive">{errors.phone.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nid">National ID Number *</Label>
                  <Input
                    id="nid"
                    type="text"
                    placeholder="123-456-7890"
                    value={nidValue}
                    onChange={handleNidChange}
                    className={errors.nid ? 'border-destructive' : ''}
                    maxLength={12}
                  />
                  {errors.nid && (
                    <p className="text-sm text-destructive">{errors.nid.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Format: xxx-xxx-xxxx (10 digits)
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Address *</Label>
                <Textarea
                  id="address"
                  placeholder="Enter your full address"
                  rows={3}
                  {...register('address')}
                  className={errors.address ? 'border-destructive' : ''}
                />
                {errors.address && (
                  <p className="text-sm text-destructive">{errors.address.message}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Appointment Details */}
          <Card>
            <CardHeader>
              <CardTitle>Appointment Details</CardTitle>
              <CardDescription>Select where and when you'd like to complete verification</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Reporting Entity *</Label>
                  <Select onValueChange={(value) => setValue('reportingEntityId', value)}>
                    <SelectTrigger className={errors.reportingEntityId ? 'border-destructive' : ''}>
                      <SelectValue placeholder="Select a reporting entity" />
                    </SelectTrigger>
                    <SelectContent>
                      {reportingEntities.map((re) => (
                        <SelectItem key={re.id} value={re.id}>
                          <div>
                            <p className="font-medium">{re.name}</p>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.reportingEntityId && (
                    <p className="text-sm text-destructive">{errors.reportingEntityId.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="appointmentDate">Appointment Date *</Label>
                  <Input
                    id="appointmentDate"
                    type="date"
                    min={minDate}
                    {...register('appointmentDate')}
                    className={errors.appointmentDate ? 'border-destructive' : ''}
                  />
                  {errors.appointmentDate && (
                    <p className="text-sm text-destructive">{errors.appointmentDate.message}</p>
                  )}
                </div>
              </div>

              {selectedRE && (
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <p className="text-sm font-medium mb-1">Selected Location</p>
                  <p className="text-sm text-muted-foreground">
                    {reportingEntities.find(re => re.id === selectedRE)?.name} - {' '}
                    {reportingEntities.find(re => re.id === selectedRE)?.address}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onSaveDraft}
              disabled={isSaving || !isDirty}
              className="sm:flex-1"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Draft'}
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="sm:flex-1"
            >
              <Send className="h-4 w-4" />
              {isLoading ? 'Submitting...' : 'Submit Application'}
            </Button>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
}
