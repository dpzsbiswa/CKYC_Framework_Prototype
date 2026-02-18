import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FileText, Plus, Clock, Save, Send, X, CheckCircle, AlertTriangle } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { applicationApi, getReportingEntities, documentApi } from '@/api/endpoints';
import { convertADToBS, convertBSToAD } from '@/utils/dateConverter';
import { NEPAL_PROVINCES, getDistrictsForProvince, getMunicipalitiesForDistrict } from '@/utils/nepalData';
// Note: NID hashing is handled on backend

// Dynamic nav items based on KIN status and pending applications
const getNavItems = (hasKinIssued: boolean, hasPendingApplication: boolean = false) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  ...(hasKinIssued || hasPendingApplication ? [] : [{ label: 'New Application', href: '/customer/application/new', icon: Plus }]),
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

// Comprehensive form schema - validation only on submit
const applicationSchema = z.object({
  // Section 1: Personal Details
  fullName: z.string().optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  dobAD: z.string().optional(),
  dobBS: z.string().optional(),
  maritalStatus: z.enum(['Single', 'Married', 'Divorced', 'Widowed']).optional(),
  spouseName: z.string().optional(),
  fathersName: z.string().optional(),
  mothersName: z.string().optional(),
  grandfathersName: z.string().optional(),
  livePhoto: z.string().optional(),

  // Section 2: Primary Identification
  nidNumber: z.string().optional(),
  nidIssueDate: z.string().optional(),
  nidFrontImage: z.string().optional(),

  // Section 3: Secondary Identification
  secondaryDocType: z.enum(['Citizenship Certificate', 'Passport', 'Driving License', 'Voter ID']).optional(),
  secondaryDocNumber: z.string().optional(),
  secondaryIssuingDistrict: z.string().optional(),
  secondaryIssueDate: z.string().optional(),
  secondaryExpiryDate: z.string().optional(),
  secondaryFrontImage: z.string().optional(),
  secondaryBackImage: z.string().optional(),

  // Section 4: Contact Details
  mobileNumber: z.string().optional(),
  emailAddress: z.string().email().optional(),
  alternativeContact: z.string().optional(),

  // Section 5: Address Details
  permanentProvince: z.string().optional(),
  permanentDistrict: z.string().optional(),
  permanentMunicipality: z.string().optional(),
  permanentWard: z.string().optional(),
  permanentTole: z.string().optional(),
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

  // Section 8: Appointment (only required on submit)
  appointmentDate: z.string().optional(),
  reportingEntityId: z.string().optional(),

  // Section 9: Consent
  consentDataSharing: z.boolean().optional(),
  declarationAccuracy: z.boolean().optional(),
}).refine((data) => {
  // Conditional: Spouse name required if married
  if (data.maritalStatus === 'Married' && !data.spouseName) {
    return false;
  }
  return true;
}, {
  message: 'Spouse name is required when marital status is Married',
  path: ['spouseName'],
}).refine((data) => {
  // Conditional: Expiry date required for Passport
  if (data.secondaryDocType === 'Passport' && !data.secondaryExpiryDate) {
    return false;
  }
  return true;
}, {
  message: 'Expiry date is required for Passport',
  path: ['secondaryExpiryDate'],
}).refine((data) => {
  // Conditional: Current address required if not same as permanent
  if (data.sameAsPermanent === 'No') {
    return !!(data.currentProvince && data.currentDistrict && data.currentMunicipality && data.currentWard && data.currentTole);
  }
  return true;
}, {
  message: 'Current address is required',
  path: ['currentProvince'],
}).refine((data) => {
  // Conditional: Back image required for Citizenship Certificate
  if (data.secondaryDocType === 'Citizenship Certificate' && !data.secondaryBackImage) {
    return false;
  }
  return true;
}, {
  message: 'Back image is required for Citizenship Certificate',
  path: ['secondaryBackImage'],
});

// Submit validation schema - all required fields
// Note: We can't use .extend() on ZodEffects, so we create a new schema
const submitSchema = z.object({
  // Section 1: Personal Details
  fullName: z.string().min(1, 'Full name is required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  dobAD: z.string().min(1, 'Date of birth (A.D.) is required'),
  dobBS: z.string().min(1, 'Date of birth (B.S.) is required'),
  maritalStatus: z.enum(['Single', 'Married', 'Divorced', 'Widowed']),
  spouseName: z.string().optional(),
  fathersName: z.string().min(1, 'Father\'s name is required'),
  mothersName: z.string().min(1, 'Mother\'s name is required'),
  grandfathersName: z.string().min(1, 'Grandfather\'s name is required'),
  livePhoto: z.string().min(1, 'Live photo is required'),

  // Section 2: Primary Identification
  nidNumber: z.string().min(1, 'NID number is required'),
  nidIssueDate: z.string().min(1, 'NID issue date is required'),
  nidFrontImage: z.string().min(1, 'NID front image is required'),

  // Section 3: Secondary Identification
  secondaryDocType: z.enum(['Citizenship Certificate', 'Passport', 'Driving License', 'Voter ID']),
  secondaryDocNumber: z.string().min(1, 'Document number is required'),
  secondaryIssuingDistrict: z.string().min(1, 'Issuing district is required'),
  secondaryIssueDate: z.string().min(1, 'Issue date is required'),
  secondaryExpiryDate: z.string().optional(),
  secondaryFrontImage: z.string().min(1, 'Front image is required'),
  secondaryBackImage: z.string().optional(),

  // Section 4: Contact Details
  mobileNumber: z.string().regex(/^[0-9]{10}$/, 'Mobile number must be 10 digits'),
  emailAddress: z.string().email('Valid email is required'),
  alternativeContact: z.string().optional(),

  // Section 5: Address Details
  permanentProvince: z.string().min(1, 'Province is required'),
  permanentDistrict: z.string().min(1, 'District is required'),
  permanentMunicipality: z.string().min(1, 'Municipality is required'),
  permanentWard: z.string().min(1, 'Ward number is required'),
  permanentTole: z.string().min(1, 'Tole/Street is required'),
  sameAsPermanent: z.enum(['Yes', 'No']),
  currentProvince: z.string().optional(),
  currentDistrict: z.string().optional(),
  currentMunicipality: z.string().optional(),
  currentWard: z.string().optional(),
  currentTole: z.string().optional(),

  // Section 6: Occupation & Income
  occupationCategory: z.enum(['Service', 'Business', 'Agriculture', 'Student', 'Foreign Employment', 'Retired', 'Others']),
  organizationName: z.string().min(1, 'Organization name is required'),
  designation: z.string().min(1, 'Designation is required'),
  sourceOfIncome: z.string().min(1, 'Source of income is required'),
  annualIncome: z.string().min(1, 'Annual income is required'),
  monthlyTransactionVolume: z.string().min(1, 'Monthly transaction volume is required'),

  // Section 7: AML/CFT Declarations
  isPEP: z.enum(['Yes', 'No']),
  isPEPFamily: z.enum(['Yes', 'No']),
  isBeneficialOwner: z.enum(['Yes', 'No']),
  fatcaDeclaration: z.enum(['Yes', 'No']),
  crsDeclaration: z.enum(['Yes', 'No']),
  criminalCaseDeclaration: z.enum(['Yes', 'No']),
  countryOfResidence: z.string().min(1, 'Country of residence is required'),
  countryOfTaxResidency: z.string().min(1, 'Country of tax residency is required'),

  // Section 8: Appointment
  appointmentDate: z.string().min(1, 'Appointment date is required'),
  reportingEntityId: z.string().min(1, 'Reporting entity is required'),

  // Section 9: Consent
  consentDataSharing: z.boolean().refine(val => val === true, 'Consent is required'),
  declarationAccuracy: z.boolean().refine(val => val === true, 'Declaration is required'),
}).refine((data) => {
  // Conditional validations
  if (data.maritalStatus === 'Married' && !data.spouseName) {
    return false;
  }
  return true;
}, {
  message: 'Spouse name is required when marital status is Married',
  path: ['spouseName'],
}).refine((data) => {
  if (data.secondaryDocType === 'Passport' && !data.secondaryExpiryDate) {
    return false;
  }
  return true;
}, {
  message: 'Expiry date is required for Passport',
  path: ['secondaryExpiryDate'],
}).refine((data) => {
  if (data.sameAsPermanent === 'No') {
    return !!(data.currentProvince && data.currentDistrict && data.currentMunicipality && data.currentWard && data.currentTole);
  }
  return true;
}, {
  message: 'Current address is required',
  path: ['currentProvince'],
});

type ApplicationFormData = z.infer<typeof applicationSchema>;

export default function ApplicationFormComprehensive() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nidValue, setNidValue] = useState('');
  const [reportingEntities, setReportingEntities] = useState<any[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<string>('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('');
  const [currentProvince, setCurrentProvince] = useState<string>('');
  const [currentDistrict, setCurrentDistrict] = useState<string>('');
  const [autoFillSection5, setAutoFillSection5] = useState(false);
  const [autoFillSection6, setAutoFillSection6] = useState(false);
  const [autoFillSection7, setAutoFillSection7] = useState(false);
  const [hasKinIssued, setHasKinIssued] = useState(false);
  const [hasPendingApplication, setHasPendingApplication] = useState(false);
  const [isCheckingKin, setIsCheckingKin] = useState(true);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [ocrValidation, setOcrValidation] = useState<{
    nidFrontImage?: { isValid: boolean; error: string | null; mismatches: string[]; confidence: number };
    secondaryDocImage?: { isValid: boolean; error: string | null; mismatches: string[]; confidence: number };
  }>({});
  const [isValidatingOcr, setIsValidatingOcr] = useState(false);
  const [extractedDocumentFields, setExtractedDocumentFields] = useState<{
    name: string | null;
    dob: string | null;
    address: string | null;
  } | null>(null);
  // Store original File objects for later upload (needed for AI stats)
  const [uploadedFiles, setUploadedFiles] = useState<{
    nidFrontImage?: File;
    secondaryFrontImage?: File;
    secondaryBackImage?: File;
  }>({});

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
    reset,
  } = useForm<ApplicationFormData>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      sameAsPermanent: 'Yes',
      consentDataSharing: false,
      declarationAccuracy: false,
    },
  });

  const maritalStatus = watch('maritalStatus');
  const sameAsPermanent = watch('sameAsPermanent');
  const secondaryDocType = watch('secondaryDocType');
  const dobAD = watch('dobAD');
  const dobBS = watch('dobBS');

  const normalizeText = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim();

  const guessAddressParts = (rawAddress: string | null | undefined) => {
    const addr = (rawAddress || '').trim();
    const addrNorm = normalizeText(addr);

    let province: string | undefined;
    let district: string | undefined;

    // Province direct match (e.g. "Bagmati Province")
    province = NEPAL_PROVINCES.find(p => addrNorm.includes(normalizeText(p)));

    // District match (scan all provinces; first match wins)
    if (!district) {
      for (const p of NEPAL_PROVINCES) {
        const districts = getDistrictsForProvince(p);
        const matched = districts.find(d => addrNorm.includes(normalizeText(d)));
        if (matched) {
          district = matched;
          province = province || p;
          break;
        }
      }
    }

    // Defaults (realistic demo)
    province = province || 'Bagmati Province';
    district = district || 'Kathmandu';

    const municipalityOptions = getMunicipalitiesForDistrict(district);
    const municipality = municipalityOptions[0] || `${district} Municipality`;

    // Ward inference (best-effort)
    const wardMatch =
      addr.match(/ward\s*(?:no\.?)?\s*[:\-]?\s*(\d{1,2})/i) ||
      addr.match(/ward\s*[-:]?\s*(\d{1,2})/i);
    const ward = wardMatch?.[1] || '10';

    // Use extracted address as "tole/street" when we have it; otherwise demo tole
    const tole = addr || 'New Baneshwor';

    return { province, district, municipality, ward, tole };
  };

  const applyAutoFillSection5 = () => {
    const extractedAddress = extractedDocumentFields?.address;
    const parts = guessAddressParts(extractedAddress);

    // Permanent address
    setSelectedProvince(parts.province);
    setSelectedDistrict(parts.district);
    setValue('permanentProvince', parts.province, { shouldDirty: true, shouldValidate: false });
    setValue('permanentDistrict', parts.district, { shouldDirty: true, shouldValidate: false });
    setValue('permanentMunicipality', parts.municipality, { shouldDirty: true, shouldValidate: false });
    setValue('permanentWard', parts.ward, { shouldDirty: true, shouldValidate: false });
    setValue('permanentTole', parts.tole, { shouldDirty: true, shouldValidate: false });

    // Current address: if user already selected "No", populate current same as permanent to satisfy required fields.
    const same = watch('sameAsPermanent');
    if (same === 'No') {
      setCurrentProvince(parts.province);
      setCurrentDistrict(parts.district);
      setValue('currentProvince', parts.province, { shouldDirty: true, shouldValidate: false });
      setValue('currentDistrict', parts.district, { shouldDirty: true, shouldValidate: false });
      setValue('currentMunicipality', parts.municipality, { shouldDirty: true, shouldValidate: false });
      setValue('currentWard', parts.ward, { shouldDirty: true, shouldValidate: false });
      setValue('currentTole', parts.tole, { shouldDirty: true, shouldValidate: false });
    } else if (!same) {
      setValue('sameAsPermanent', 'Yes', { shouldDirty: true, shouldValidate: false });
    }

    toast({
      title: 'Section 5 auto-filled',
      description: extractedAddress
        ? 'Filled using address extracted from your document (with best-effort parsing).'
        : 'Filled using realistic demo address details.',
    });
  };

  const applyAutoFillSection6 = () => {
    setValue('occupationCategory', 'Service', { shouldDirty: true, shouldValidate: false });
    setValue('organizationName', 'Everest Digital Solutions Pvt. Ltd.', { shouldDirty: true, shouldValidate: false });
    setValue('designation', 'Account Officer', { shouldDirty: true, shouldValidate: false });
    setValue('sourceOfIncome', 'Salary', { shouldDirty: true, shouldValidate: false });
    setValue('annualIncome', '800000', { shouldDirty: true, shouldValidate: false });
    setValue('monthlyTransactionVolume', '100000', { shouldDirty: true, shouldValidate: false });

    toast({
      title: 'Section 6 auto-filled',
      description: 'Filled with realistic demo occupation and income details.',
    });
  };

  const applyAutoFillSection7 = () => {
    setValue('isPEP', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('isPEPFamily', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('isBeneficialOwner', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('fatcaDeclaration', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('crsDeclaration', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('criminalCaseDeclaration', 'No', { shouldDirty: true, shouldValidate: false });
    setValue('countryOfResidence', 'Nepal', { shouldDirty: true, shouldValidate: false });
    setValue('countryOfTaxResidency', 'Nepal', { shouldDirty: true, shouldValidate: false });

    toast({
      title: 'Section 7 auto-filled',
      description: 'Filled with typical non-PEP AML/CFT declarations (demo).',
    });
  };

  useEffect(() => {
    checkKinStatus();
    fetchReportingEntities();
    if (id) {
      loadDraft(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const checkKinStatus = async () => {
    // Only check if creating a new application (not editing existing draft)
    if (!id) {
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
    } else {
      setIsCheckingKin(false);
    }
  };

  // Date conversion handler - convert A.D. to B.S. only
  useEffect(() => {
    if (dobAD) {
      try {
        const bsDate = convertADToBS(dobAD);
        setValue('dobBS', bsDate, { shouldValidate: false });
      } catch (error) {
        console.error('Date conversion error:', error);
      }
    } else {
      // Clear B.S. date if A.D. is cleared
      setValue('dobBS', '', { shouldValidate: false });
    }
  }, [dobAD, setValue]);

  const fetchReportingEntities = async () => {
    try {
      const response = await getReportingEntities();
      // Show all available reporting entities
      setReportingEntities(response.data || []);
    } catch (error) {
      console.error('Failed to fetch reporting entities:', error);
      setReportingEntities([]);
    }
  };

  const loadDraft = async (draftId: string) => {
    try {
      const response = await applicationApi.getById(draftId);
      if (response.data.formData) {
        reset(response.data.formData);
        // Load NID value for masking
        if (response.data.formData.nidNumber) {
          setNidValue(response.data.formData.nidNumber);
        }
        // Load province/district for address dropdowns
        if (response.data.formData.permanentProvince) {
          setSelectedProvince(response.data.formData.permanentProvince);
        }
        if (response.data.formData.permanentDistrict) {
          setSelectedDistrict(response.data.formData.permanentDistrict);
        }
        if (response.data.formData.currentProvince) {
          setCurrentProvince(response.data.formData.currentProvince);
        }
        if (response.data.formData.currentDistrict) {
          setCurrentDistrict(response.data.formData.currentDistrict);
        }
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load draft',
        variant: 'destructive',
      });
    }
  };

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
    setValue('nidNumber', digitsOnly);
  };

  const handleFileUpload = async (field: string, file: File, inputElement?: HTMLInputElement) => {
    if (!file.type.match(/^image\/(jpeg|jpg|png)$/)) {
      toast({
        title: 'Invalid file type',
        description: 'Only JPG and PNG images are allowed',
        variant: 'destructive',
      });
      return;
    }

    // Reset the file input so the same file can be selected again
    if (inputElement) {
      inputElement.value = '';
    }

    // Store original file for later upload to database (for AI stats)
    setUploadedFiles(prev => ({ ...prev, [field]: file }));

    // Store file as base64 for form
    const reader = new FileReader();
    reader.onloadend = () => {
      setValue(field as any, reader.result as string);
    };
    reader.readAsDataURL(file);

    // Perform OCR validation for NID and Secondary documents
    if (field === 'nidFrontImage') {
      const nidNumber = watch('nidNumber');
      if (!nidNumber || nidNumber.replace(/\D/g, '').length < 10) {
        toast({
          title: 'NID Number Required',
          description: 'Please enter your NID number before uploading the document image.',
          variant: 'destructive',
        });
        return;
      }

      setIsValidatingOcr(true);
      try {
        const validationResult = await documentApi.validate(file, nidNumber, 'NID');
        setExtractedDocumentFields(validationResult.data.extractedFields || null);
        
        setOcrValidation(prev => ({
          ...prev,
          nidFrontImage: {
            isValid: validationResult.data.isValid,
            error: validationResult.data.error,
            mismatches: validationResult.data.mismatches,
            confidence: validationResult.data.confidence,
          },
        }));

        if (!validationResult.data.isValid) {
          toast({
            title: 'Document Number Mismatch',
            description: validationResult.data.error || 'The document number extracted from the image does not match the entered number.',
            variant: 'destructive',
          });
          // Clear the image field if validation fails
          setValue('nidFrontImage', '');
        } else {
          toast({
            title: 'Document Validated',
            description: `NID number verified successfully (${(validationResult.data.confidence * 100).toFixed(0)}% confidence)`,
            variant: 'default',
          });
        }
      } catch (error: any) {
        console.error('OCR validation error:', error);
        toast({
          title: 'Validation Error',
          description: error.response?.data?.error || 'Failed to validate document. Please try again.',
          variant: 'destructive',
        });
        setValue('nidFrontImage', '');
      } finally {
        setIsValidatingOcr(false);
      }
    } else if (field === 'secondaryFrontImage') {
      const secondaryDocNumber = watch('secondaryDocNumber');
      if (!secondaryDocNumber) {
        toast({
          title: 'Document Number Required',
          description: 'Please enter the secondary document number before uploading the document image.',
          variant: 'destructive',
        });
        return;
      }

      setIsValidatingOcr(true);
      try {
        const validationResult = await documentApi.validate(file, secondaryDocNumber, 'SECONDARY');
        setExtractedDocumentFields(validationResult.data.extractedFields || null);
        
        setOcrValidation(prev => ({
          ...prev,
          secondaryDocImage: {
            isValid: validationResult.data.isValid,
            error: validationResult.data.error,
            mismatches: validationResult.data.mismatches,
            confidence: validationResult.data.confidence,
          },
        }));

        if (!validationResult.data.isValid) {
          toast({
            title: 'Document Number Mismatch',
            description: validationResult.data.error || 'The document number extracted from the image does not match the entered number.',
            variant: 'destructive',
          });
          setValue('secondaryFrontImage', '');
        } else {
          toast({
            title: 'Document Validated',
            description: `Document number verified successfully (${(validationResult.data.confidence * 100).toFixed(0)}% confidence)`,
            variant: 'default',
          });
        }
      } catch (error: any) {
        console.error('OCR validation error:', error);
        toast({
          title: 'Validation Error',
          description: error.response?.data?.error || 'Failed to validate document. Please try again.',
          variant: 'destructive',
        });
        setValue('secondaryFrontImage', '');
      } finally {
        setIsValidatingOcr(false);
      }
    }
  };


  const onSaveDraft = async (data: ApplicationFormData) => {
    setIsSaving(true);
    try {
      if (id) {
        await applicationApi.update(id, { formData: data, status: 'DRAFT' });
      } else {
        const response = await applicationApi.create({ formData: data, status: 'DRAFT' });
        if (response.data.id) {
          navigate(`/customer/application/${response.data.id}/edit`, { replace: true });
        }
      }
      toast({
        title: 'Draft saved',
        description: 'Your application has been saved as a draft.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to save draft',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const onSubmit = async (data: ApplicationFormData) => {
    // Check OCR validation before submitting
    if (data.nidFrontImage && ocrValidation.nidFrontImage && !ocrValidation.nidFrontImage.isValid) {
      toast({
        title: 'NID Validation Failed',
        description: 'Please fix the NID document validation error before submitting.',
        variant: 'destructive',
      });
      return;
    }

    if (data.secondaryFrontImage && ocrValidation.secondaryDocImage && !ocrValidation.secondaryDocImage.isValid) {
      toast({
        title: 'Secondary Document Validation Failed',
        description: 'Please fix the secondary document validation error before submitting.',
        variant: 'destructive',
      });
      return;
    }

    // Validate with submit schema
    const submitValidation = submitSchema.safeParse(data);
    if (!submitValidation.success) {
      const firstError = submitValidation.error.errors[0];
      toast({
        title: 'Validation Error',
        description: firstError.message,
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      // First, update/create the application with all form data including appointment and reporting entity
      const submitData = {
        formData: data,
        status: 'DRAFT', // Set as draft first, then submit
        appointmentDate: data.appointmentDate,
        reportingEntityId: data.reportingEntityId,
      };

      let applicationId = id;
      if (!applicationId) {
        const response = await applicationApi.create(submitData);
        applicationId = response.data.id;
      } else {
        await applicationApi.update(applicationId, submitData);
      }

      // Upload documents to save them in the database (required for AI stats)
      // Use stored File objects if available, otherwise convert base64
      const documentUploads: Promise<any>[] = [];

      // Helper function to convert base64 to File (fallback if original file not stored)
      const base64ToFile = (base64String: string, filename: string, mimeType: string): File => {
        const base64Data = base64String.split(',')[1] || base64String;
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: mimeType });
        return new File([blob], filename, { type: mimeType });
      };

      // Upload NID document if validated and file exists
      if (data.nidFrontImage && ocrValidation.nidFrontImage?.isValid) {
        const nidFile = uploadedFiles.nidFrontImage || base64ToFile(data.nidFrontImage, 'nid-front.jpg', 'image/jpeg');
        documentUploads.push(
          documentApi.upload(applicationId, nidFile, 'NID').catch(err => {
            console.error('Failed to upload NID document:', err);
            // Don't fail the entire submission if document upload fails
            return null;
          })
        );
      }

      // Upload Secondary document if validated and file exists
      if (data.secondaryFrontImage && ocrValidation.secondaryDocImage?.isValid) {
        const secondaryFile = uploadedFiles.secondaryFrontImage || base64ToFile(data.secondaryFrontImage, 'secondary-front.jpg', 'image/jpeg');
        documentUploads.push(
          documentApi.upload(applicationId, secondaryFile, 'SECONDARY').catch(err => {
            console.error('Failed to upload Secondary document:', err);
            return null;
          })
        );
      }

      // Upload secondary back image if exists
      if (data.secondaryBackImage) {
        const secondaryBackFile = uploadedFiles.secondaryBackImage || base64ToFile(data.secondaryBackImage, 'secondary-back.jpg', 'image/jpeg');
        documentUploads.push(
          documentApi.upload(applicationId, secondaryBackFile, 'SECONDARY').catch(err => {
            console.error('Failed to upload Secondary back document:', err);
            return null;
          })
        );
      }

      // Wait for all document uploads to complete (don't fail submission if upload fails)
      if (documentUploads.length > 0) {
        await Promise.allSettled(documentUploads);
        console.log(`[Form Submission] Uploaded ${documentUploads.length} document(s) for application ${applicationId}`);
      }

      // Now submit the application
      await applicationApi.submit(applicationId);

      toast({
        title: 'Application submitted!',
        description: 'Your CKYC application has been submitted successfully.',
      });
      navigate('/customer/dashboard');
    } catch (error: any) {
      toast({
        title: 'Submission failed',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Get min date for appointment (today - allows same day appointments)
  const today = new Date();
  const minDate = today.toISOString().split('T')[0];

  // Get dynamic nav items
  const navItems = getNavItems(hasKinIssued, hasPendingApplication);

  // Show loading state while checking KIN status for new applications
  if (isCheckingKin && !id) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Checking application status...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  // Prevent rendering form if KIN is issued or if there's a pending application and trying to create new application
  if ((hasKinIssued || hasPendingApplication) && !id) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
          <Card>
            <CardContent className="py-12 text-center">
              <div className="p-4 rounded-lg bg-success/10 border border-success/20 mb-4">
                <div className="flex items-center justify-center gap-2 text-success mb-2">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-medium">
                    {hasKinIssued ? 'KIN Already Issued' : 'Application Already Started'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {hasKinIssued 
                    ? 'A KIN has already been issued for your account. You cannot create new applications.'
                    : 'You have already started an application. Please edit/resubmit the same application.'}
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

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">CKYC Application Form</h1>
          <p className="text-muted-foreground">Complete all sections to submit your KYC application</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Section 1: Personal Details */}
          <Card>
            <CardHeader>
              <CardTitle>Section 1: Personal Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name <span className="text-destructive">*</span></Label>
                  <Input id="fullName" {...register('fullName')} className={errors.fullName ? 'border-destructive' : ''} />
                  {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>Gender <span className="text-destructive">*</span></Label>
                  <Controller
                    name="gender"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Male" id="male" />
                          <Label htmlFor="male">Male</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Female" id="female" />
                          <Label htmlFor="female">Female</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="Other" id="other" />
                          <Label htmlFor="other">Other</Label>
                        </div>
                      </RadioGroup>
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dobAD">Date of Birth (A.D.) <span className="text-destructive">*</span></Label>
                  <Input id="dobAD" type="date" {...register('dobAD')} className={errors.dobAD ? 'border-destructive' : ''} />
                  {errors.dobAD && <p className="text-sm text-destructive">{errors.dobAD.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dobBS">Date of Birth (B.S.) <span className="text-destructive">*</span></Label>
                  <Controller
                    name="dobBS"
                    control={control}
                    render={({ field }) => (
                      <Input 
                        id="dobBS" 
                        type="date" 
                        value={field.value || ''} 
                        onChange={() => {}} // Prevent manual changes
                        disabled 
                        className={`${errors.dobBS ? 'border-destructive' : ''} bg-muted cursor-not-allowed`} 
                      />
                    )}
                  />
                  {errors.dobBS && <p className="text-sm text-destructive">{errors.dobBS.message}</p>}
                  <p className="text-xs text-muted-foreground">Auto-calculated from A.D. date</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Marital Status <span className="text-destructive">*</span></Label>
                <Controller
                  name="maritalStatus"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className={errors.maritalStatus ? 'border-destructive' : ''}>
                        <SelectValue placeholder="Select marital status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Single">Single</SelectItem>
                        <SelectItem value="Married">Married</SelectItem>
                        <SelectItem value="Divorced">Divorced</SelectItem>
                        <SelectItem value="Widowed">Widowed</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.maritalStatus && <p className="text-sm text-destructive">{errors.maritalStatus.message}</p>}
              </div>

              {maritalStatus === 'Married' && (
                <div className="space-y-2">
                  <Label htmlFor="spouseName">Spouse's Name <span className="text-destructive">*</span></Label>
                  <Input id="spouseName" {...register('spouseName')} className={errors.spouseName ? 'border-destructive' : ''} />
                  {errors.spouseName && <p className="text-sm text-destructive">{errors.spouseName.message}</p>}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fathersName">Father's Name <span className="text-destructive">*</span></Label>
                  <Input id="fathersName" {...register('fathersName')} className={errors.fathersName ? 'border-destructive' : ''} />
                  {errors.fathersName && <p className="text-sm text-destructive">{errors.fathersName.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="mothersName">Mother's Name <span className="text-destructive">*</span></Label>
                  <Input id="mothersName" {...register('mothersName')} className={errors.mothersName ? 'border-destructive' : ''} />
                  {errors.mothersName && <p className="text-sm text-destructive">{errors.mothersName.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="grandfathersName">Grandfather's Name <span className="text-destructive">*</span></Label>
                  <Input id="grandfathersName" {...register('grandfathersName')} className={errors.grandfathersName ? 'border-destructive' : ''} />
                  {errors.grandfathersName && <p className="text-sm text-destructive">{errors.grandfathersName.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="livePhoto">Photo holding National ID <span className="text-destructive">*</span></Label>
                <Input
                  id="livePhoto"
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload('livePhoto', e.target.files[0], e.target)}
                  className={errors.livePhoto ? 'border-destructive' : ''}
                />
                {errors.livePhoto && <p className="text-sm text-destructive">{errors.livePhoto.message}</p>}
                {watch('livePhoto') && (
                  <div className="relative inline-block">
                    <img src={watch('livePhoto')} alt="Photo holding NID" className="h-32 w-auto rounded border" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute -top-2 -right-2 h-6 w-6 p-0"
                      onClick={() => setValue('livePhoto', '')}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Upload a photo of yourself holding your National ID (JPG/PNG only)</p>
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Primary Identification */}
          <Card>
            <CardHeader>
              <CardTitle>Section 2: Primary Identification Document</CardTitle>
              <CardDescription>National ID (NID) - Fixed, non-editable</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Document Type</Label>
                <Input value="National ID (NID)" disabled className="bg-muted" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nidNumber">NID Number <span className="text-destructive">*</span></Label>
                <Input
                  id="nidNumber"
                  type="text"
                  placeholder="123-456-7890"
                  value={nidValue}
                  onChange={handleNidChange}
                  className={errors.nidNumber ? 'border-destructive' : ''}
                  maxLength={12}
                />
                {errors.nidNumber && <p className="text-sm text-destructive">{errors.nidNumber.message}</p>}
                <p className="text-xs text-muted-foreground">Format: xxx-xxx-xxxx (10 digits)</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nidIssueDate">NID Issue Date <span className="text-destructive">*</span></Label>
                <Input id="nidIssueDate" type="date" {...register('nidIssueDate')} className={errors.nidIssueDate ? 'border-destructive' : ''} />
                {errors.nidIssueDate && <p className="text-sm text-destructive">{errors.nidIssueDate.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="nidFrontImage">NID Front Image <span className="text-destructive">*</span></Label>
                <Input
                  id="nidFrontImage"
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload('nidFrontImage', e.target.files[0], e.target)}
                  disabled={isValidatingOcr}
                  className={errors.nidFrontImage || (ocrValidation.nidFrontImage && !ocrValidation.nidFrontImage.isValid) ? 'border-destructive' : ''}
                />
                {isValidatingOcr && (
                  <p className="text-sm text-muted-foreground">Processing OCR validation...</p>
                )}
                {errors.nidFrontImage && <p className="text-sm text-destructive">{errors.nidFrontImage.message}</p>}
                {ocrValidation.nidFrontImage && !ocrValidation.nidFrontImage.isValid && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                    <p className="text-sm font-medium text-destructive mb-1">Document Number Mismatch</p>
                    <p className="text-sm text-destructive/90">{ocrValidation.nidFrontImage.error}</p>
                    {ocrValidation.nidFrontImage.mismatches.length > 0 && (
                      <ul className="mt-2 text-sm text-destructive/80 list-disc list-inside">
                        {ocrValidation.nidFrontImage.mismatches.map((mismatch, idx) => (
                          <li key={idx}>{mismatch}</li>
                        ))}
                      </ul>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      Please ensure the NID number you entered matches the document number visible in the uploaded image.
                    </p>
                  </div>
                )}
                {ocrValidation.nidFrontImage && ocrValidation.nidFrontImage.isValid && (
                  <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                    <p className="text-sm font-medium text-success flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      Document Number Verified
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Confidence: {(ocrValidation.nidFrontImage.confidence * 100).toFixed(0)}%
                    </p>
                  </div>
                )}
                {watch('nidFrontImage') && (
                  <div className="relative inline-block">
                    <img src={watch('nidFrontImage')} alt="NID Front" className="h-32 w-auto rounded border" />
                    {ocrValidation.nidFrontImage && ocrValidation.nidFrontImage.isValid && (
                      <div className="absolute top-2 right-2 bg-success text-success-foreground rounded-full p-1">
                        <CheckCircle className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Upload a clear photo of your NID front side. The document number will be automatically verified.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Secondary Identification Document */}
          <Card>
            <CardHeader>
              <CardTitle>Section 3: Secondary Identification Document</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Document Type <span className="text-destructive">*</span></Label>
                <Controller
                  name="secondaryDocType"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className={errors.secondaryDocType ? 'border-destructive' : ''}>
                        <SelectValue placeholder="Select document type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Citizenship Certificate">Citizenship Certificate</SelectItem>
                        <SelectItem value="Passport">Passport</SelectItem>
                        <SelectItem value="Driving License">Driving License</SelectItem>
                        <SelectItem value="Voter ID">Voter ID</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.secondaryDocType && <p className="text-sm text-destructive">{errors.secondaryDocType.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="secondaryDocNumber">Document Number <span className="text-destructive">*</span></Label>
                  <Input id="secondaryDocNumber" {...register('secondaryDocNumber')} className={errors.secondaryDocNumber ? 'border-destructive' : ''} />
                  {errors.secondaryDocNumber && <p className="text-sm text-destructive">{errors.secondaryDocNumber.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondaryIssuingDistrict">Issuing District <span className="text-destructive">*</span></Label>
                  <Input id="secondaryIssuingDistrict" {...register('secondaryIssuingDistrict')} className={errors.secondaryIssuingDistrict ? 'border-destructive' : ''} />
                  {errors.secondaryIssuingDistrict && <p className="text-sm text-destructive">{errors.secondaryIssuingDistrict.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="secondaryIssueDate">Issue Date <span className="text-destructive">*</span></Label>
                  <Input id="secondaryIssueDate" type="date" {...register('secondaryIssueDate')} className={errors.secondaryIssueDate ? 'border-destructive' : ''} />
                  {errors.secondaryIssueDate && <p className="text-sm text-destructive">{errors.secondaryIssueDate.message}</p>}
                </div>

                {secondaryDocType === 'Passport' && (
                  <div className="space-y-2">
                    <Label htmlFor="secondaryExpiryDate">Expiry Date <span className="text-destructive">*</span></Label>
                    <Input id="secondaryExpiryDate" type="date" {...register('secondaryExpiryDate')} className={errors.secondaryExpiryDate ? 'border-destructive' : ''} />
                    {errors.secondaryExpiryDate && <p className="text-sm text-destructive">{errors.secondaryExpiryDate.message}</p>}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="secondaryFrontImage">Front Image <span className="text-destructive">*</span></Label>
                  <Input
                    id="secondaryFrontImage"
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    onChange={(e) => e.target.files?.[0] && handleFileUpload('secondaryFrontImage', e.target.files[0], e.target)}
                    disabled={isValidatingOcr}
                    className={errors.secondaryFrontImage || (ocrValidation.secondaryDocImage && !ocrValidation.secondaryDocImage.isValid) ? 'border-destructive' : ''}
                  />
                  {isValidatingOcr && (
                    <p className="text-sm text-muted-foreground">Processing OCR validation...</p>
                  )}
                  {errors.secondaryFrontImage && <p className="text-sm text-destructive">{errors.secondaryFrontImage.message}</p>}
                  {ocrValidation.secondaryDocImage && !ocrValidation.secondaryDocImage.isValid && (
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                      <p className="text-sm font-medium text-destructive mb-1">Document Number Mismatch</p>
                      <p className="text-sm text-destructive/90">{ocrValidation.secondaryDocImage.error}</p>
                      {ocrValidation.secondaryDocImage.mismatches.length > 0 && (
                        <ul className="mt-2 text-sm text-destructive/80 list-disc list-inside">
                          {ocrValidation.secondaryDocImage.mismatches.map((mismatch, idx) => (
                            <li key={idx}>{mismatch}</li>
                          ))}
                        </ul>
                      )}
                      <p className="text-xs text-muted-foreground mt-2">
                        Please ensure the document number you entered matches the number visible in the uploaded image.
                      </p>
                    </div>
                  )}
                  {ocrValidation.secondaryDocImage && ocrValidation.secondaryDocImage.isValid && (
                    <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                      <p className="text-sm font-medium text-success flex items-center gap-2">
                        <CheckCircle className="h-4 w-4" />
                        Document Number Verified
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Confidence: {(ocrValidation.secondaryDocImage.confidence * 100).toFixed(0)}%
                      </p>
                    </div>
                  )}
                  {watch('secondaryFrontImage') && (
                    <div className="relative inline-block mt-2">
                      <img src={watch('secondaryFrontImage')} alt="Front" className="h-32 w-auto rounded border" />
                      {ocrValidation.secondaryDocImage && ocrValidation.secondaryDocImage.isValid && (
                        <div className="absolute top-2 right-2 bg-success text-success-foreground rounded-full p-1">
                          <CheckCircle className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Upload a clear photo of the document front. The document number will be automatically verified.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondaryBackImage">
                    Back Image
                    {secondaryDocType === 'Citizenship Certificate' && <span className="text-destructive">*</span>}
                    {(secondaryDocType === 'Passport' || secondaryDocType === 'Driving License' || secondaryDocType === 'Voter ID') && ' (Optional)'}
                  </Label>
                  <Input
                    id="secondaryBackImage"
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    onChange={(e) => e.target.files?.[0] && handleFileUpload('secondaryBackImage', e.target.files[0], e.target)}
                    className={errors.secondaryBackImage ? 'border-destructive' : ''}
                  />
                  {errors.secondaryBackImage && <p className="text-sm text-destructive">{errors.secondaryBackImage.message as string}</p>}
                  {watch('secondaryBackImage') && (
                    <img src={watch('secondaryBackImage')} alt="Back" className="h-32 w-auto rounded border mt-2" />
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Contact Details */}
          <Card>
            <CardHeader>
              <CardTitle>Section 4: Contact Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="mobileNumber">Mobile Number <span className="text-destructive">*</span></Label>
                  <Input id="mobileNumber" {...register('mobileNumber')} className={errors.mobileNumber ? 'border-destructive' : ''} />
                  {errors.mobileNumber && <p className="text-sm text-destructive">{errors.mobileNumber.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="emailAddress">Email Address (NID Registered) <span className="text-destructive">*</span></Label>
                  <Input id="emailAddress" type="email" {...register('emailAddress')} className={errors.emailAddress ? 'border-destructive' : ''} />
                  {errors.emailAddress && <p className="text-sm text-destructive">{errors.emailAddress.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="alternativeContact">Alternative Contact Number (Optional)</Label>
                <Input id="alternativeContact" {...register('alternativeContact')} />
              </div>
            </CardContent>
          </Card>

          {/* Section 5: Address Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <CardTitle>Section 5: Address Details</CardTitle>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="autofill-section-5"
                    checked={autoFillSection5}
                    onCheckedChange={(checked) => {
                      const isChecked = checked === true;
                      setAutoFillSection5(isChecked);
                      if (isChecked) applyAutoFillSection5();
                    }}
                  />
                  <Label htmlFor="autofill-section-5" className="text-sm font-normal cursor-pointer">
                    Auto-fill record
                  </Label>
                </div>
              </div>
              <CardDescription>
                Uses extracted document address when available; otherwise fills realistic demo values.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-4">Permanent Address</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Province <span className="text-destructive">*</span></Label>
                    <Controller
                      name="permanentProvince"
                      control={control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={(value) => {
                          field.onChange(value);
                          setSelectedProvince(value);
                          setValue('permanentDistrict', '');
                        }}>
                          <SelectTrigger className={errors.permanentProvince ? 'border-destructive' : ''}>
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
                    {errors.permanentProvince && <p className="text-sm text-destructive">{errors.permanentProvince.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>District <span className="text-destructive">*</span></Label>
                    <Controller
                      name="permanentDistrict"
                      control={control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={(value) => {
                          field.onChange(value);
                          setSelectedDistrict(value);
                          setValue('permanentMunicipality', '');
                        }} disabled={!selectedProvince}>
                          <SelectTrigger className={errors.permanentDistrict ? 'border-destructive' : ''}>
                            <SelectValue placeholder="Select district" />
                          </SelectTrigger>
                          <SelectContent>
                            {getDistrictsForProvince(selectedProvince).map((district) => (
                              <SelectItem key={district} value={district}>{district}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.permanentDistrict && <p className="text-sm text-destructive">{errors.permanentDistrict.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>Municipality / Rural Municipality <span className="text-destructive">*</span></Label>
                    <Controller
                      name="permanentMunicipality"
                      control={control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange} disabled={!selectedDistrict}>
                          <SelectTrigger className={errors.permanentMunicipality ? 'border-destructive' : ''}>
                            <SelectValue placeholder="Select municipality" />
                          </SelectTrigger>
                          <SelectContent>
                            {getMunicipalitiesForDistrict(selectedDistrict).map((municipality) => (
                              <SelectItem key={municipality} value={municipality}>{municipality}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.permanentMunicipality && <p className="text-sm text-destructive">{errors.permanentMunicipality.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="permanentWard">Ward Number <span className="text-destructive">*</span></Label>
                    <Input id="permanentWard" {...register('permanentWard')} className={errors.permanentWard ? 'border-destructive' : ''} />
                    {errors.permanentWard && <p className="text-sm text-destructive">{errors.permanentWard.message}</p>}
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="permanentTole">Tole / Street <span className="text-destructive">*</span></Label>
                    <Input id="permanentTole" {...register('permanentTole')} className={errors.permanentTole ? 'border-destructive' : ''} />
                    {errors.permanentTole && <p className="text-sm text-destructive">{errors.permanentTole.message}</p>}
                  </div>
                </div>
              </div>

              <div>
                <div className="space-y-2 mb-4">
                  <Label>Same as Permanent Address? <span className="text-destructive">*</span></Label>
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
                        <Label>Province <span className="text-destructive">*</span></Label>
                        <Controller
                          name="currentProvince"
                          control={control}
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={(value) => {
                              field.onChange(value);
                              setCurrentProvince(value);
                              setValue('currentDistrict', '');
                            }}>
                              <SelectTrigger className={errors.currentProvince ? 'border-destructive' : ''}>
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
                        {errors.currentProvince && <p className="text-sm text-destructive">{errors.currentProvince.message}</p>}
                      </div>

                      <div className="space-y-2">
                        <Label>District <span className="text-destructive">*</span></Label>
                        <Controller
                          name="currentDistrict"
                          control={control}
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={(value) => {
                              field.onChange(value);
                              setCurrentDistrict(value);
                              setValue('currentMunicipality', '');
                            }} disabled={!currentProvince}>
                              <SelectTrigger className={errors.currentDistrict ? 'border-destructive' : ''}>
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
                        {errors.currentDistrict && <p className="text-sm text-destructive">{errors.currentDistrict.message}</p>}
                      </div>

                      <div className="space-y-2">
                        <Label>Municipality / Rural Municipality <span className="text-destructive">*</span></Label>
                        <Controller
                          name="currentMunicipality"
                          control={control}
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={field.onChange} disabled={!currentDistrict}>
                              <SelectTrigger className={errors.currentMunicipality ? 'border-destructive' : ''}>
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
                        {errors.currentMunicipality && <p className="text-sm text-destructive">{errors.currentMunicipality.message}</p>}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="currentWard">Ward Number <span className="text-destructive">*</span></Label>
                        <Input id="currentWard" {...register('currentWard')} className={errors.currentWard ? 'border-destructive' : ''} />
                        {errors.currentWard && <p className="text-sm text-destructive">{errors.currentWard.message}</p>}
                      </div>

                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="currentTole">Tole / Street <span className="text-destructive">*</span></Label>
                        <Input id="currentTole" {...register('currentTole')} className={errors.currentTole ? 'border-destructive' : ''} />
                        {errors.currentTole && <p className="text-sm text-destructive">{errors.currentTole.message}</p>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Section 6: Occupation & Income Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <CardTitle>Section 6: Occupation & Income Details</CardTitle>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="autofill-section-6"
                    checked={autoFillSection6}
                    onCheckedChange={(checked) => {
                      const isChecked = checked === true;
                      setAutoFillSection6(isChecked);
                      if (isChecked) applyAutoFillSection6();
                    }}
                  />
                  <Label htmlFor="autofill-section-6" className="text-sm font-normal cursor-pointer">
                    Auto-fill record
                  </Label>
                </div>
              </div>
              <CardDescription>Fills a realistic demo occupation and income profile.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Occupation Category <span className="text-destructive">*</span></Label>
                <Controller
                  name="occupationCategory"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className={errors.occupationCategory ? 'border-destructive' : ''}>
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
                {errors.occupationCategory && <p className="text-sm text-destructive">{errors.occupationCategory.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="organizationName">Organization / Business Name <span className="text-destructive">*</span></Label>
                  <Input id="organizationName" {...register('organizationName')} className={errors.organizationName ? 'border-destructive' : ''} />
                  {errors.organizationName && <p className="text-sm text-destructive">{errors.organizationName.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="designation">Designation / Nature of Work <span className="text-destructive">*</span></Label>
                  <Input id="designation" {...register('designation')} className={errors.designation ? 'border-destructive' : ''} />
                  {errors.designation && <p className="text-sm text-destructive">{errors.designation.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sourceOfIncome">Source of Income <span className="text-destructive">*</span></Label>
                <Input id="sourceOfIncome" {...register('sourceOfIncome')} className={errors.sourceOfIncome ? 'border-destructive' : ''} />
                {errors.sourceOfIncome && <p className="text-sm text-destructive">{errors.sourceOfIncome.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="annualIncome">Estimated Annual Income (NRB Slabs) <span className="text-destructive">*</span></Label>
                  <Input id="annualIncome" {...register('annualIncome')} className={errors.annualIncome ? 'border-destructive' : ''} />
                  {errors.annualIncome && <p className="text-sm text-destructive">{errors.annualIncome.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="monthlyTransactionVolume">Expected Monthly Transaction Volume <span className="text-destructive">*</span></Label>
                  <Input id="monthlyTransactionVolume" {...register('monthlyTransactionVolume')} className={errors.monthlyTransactionVolume ? 'border-destructive' : ''} />
                  {errors.monthlyTransactionVolume && <p className="text-sm text-destructive">{errors.monthlyTransactionVolume.message}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 7: AML / CFT Declarations */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <CardTitle>Section 7: AML / CFT Declarations</CardTitle>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="autofill-section-7"
                    checked={autoFillSection7}
                    onCheckedChange={(checked) => {
                      const isChecked = checked === true;
                      setAutoFillSection7(isChecked);
                      if (isChecked) applyAutoFillSection7();
                    }}
                  />
                  <Label htmlFor="autofill-section-7" className="text-sm font-normal cursor-pointer">
                    Auto-fill record
                  </Label>
                </div>
              </div>
              <CardDescription>Fills typical “No” declarations and Nepal residency (demo).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Politically Exposed Person (PEP)? <span className="text-destructive">*</span></Label>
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
                  {errors.isPEP && <p className="text-sm text-destructive">{errors.isPEP.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>Family Member of PEP? <span className="text-destructive">*</span></Label>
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
                  {errors.isPEPFamily && <p className="text-sm text-destructive">{errors.isPEPFamily.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>Beneficial Owner? <span className="text-destructive">*</span></Label>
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
                  {errors.isBeneficialOwner && <p className="text-sm text-destructive">{errors.isBeneficialOwner.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>FATCA Declaration <span className="text-destructive">*</span></Label>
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
                  {errors.fatcaDeclaration && <p className="text-sm text-destructive">{errors.fatcaDeclaration.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>CRS Declaration <span className="text-destructive">*</span></Label>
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
                  {errors.crsDeclaration && <p className="text-sm text-destructive">{errors.crsDeclaration.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>Any Criminal / Legal Case Declaration? <span className="text-destructive">*</span></Label>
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
                  {errors.criminalCaseDeclaration && <p className="text-sm text-destructive">{errors.criminalCaseDeclaration.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="countryOfResidence">Country of Residence <span className="text-destructive">*</span></Label>
                  <Input id="countryOfResidence" {...register('countryOfResidence')} className={errors.countryOfResidence ? 'border-destructive' : ''} />
                  {errors.countryOfResidence && <p className="text-sm text-destructive">{errors.countryOfResidence.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="countryOfTaxResidency">Country of Tax Residency <span className="text-destructive">*</span></Label>
                  <Input id="countryOfTaxResidency" {...register('countryOfTaxResidency')} className={errors.countryOfTaxResidency ? 'border-destructive' : ''} />
                  {errors.countryOfTaxResidency && <p className="text-sm text-destructive">{errors.countryOfTaxResidency.message}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 8 & 9: Appointment and Consent (only shown/required on final submit) */}
          <Card>
            <CardHeader>
              <CardTitle>Section 8: Appointment & Reporting Entity</CardTitle>
              <CardDescription>Required only for final submission</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="appointmentDate">Appointment Date <span className="text-destructive">*</span></Label>
                  <Input id="appointmentDate" type="date" min={minDate} {...register('appointmentDate')} className={errors.appointmentDate ? 'border-destructive' : ''} />
                  {errors.appointmentDate && <p className="text-sm text-destructive">{errors.appointmentDate.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label>Reporting Entity <span className="text-destructive">*</span></Label>
                  <Controller
                    name="reportingEntityId"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange} disabled={reportingEntities.length === 0}>
                        <SelectTrigger className={errors.reportingEntityId ? 'border-destructive' : ''}>
                          <SelectValue placeholder={reportingEntities.length === 0 ? "Loading..." : "Select reporting entity"} />
                        </SelectTrigger>
                        <SelectContent>
                          {reportingEntities.map((re) => (
                            <SelectItem key={re.id} value={re.id}>
                              {re.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.reportingEntityId && <p className="text-sm text-destructive">{errors.reportingEntityId.message}</p>}
                  {reportingEntities.length === 0 && (
                    <p className="text-xs text-muted-foreground">No reporting entities available. Please contact support.</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Section 9: Consent & Submission</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-start gap-2">
                  <Controller
                    name="consentDataSharing"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className={errors.consentDataSharing ? 'border-destructive' : ''}
                      />
                    )}
                  />
                  <Label className="font-normal">
                    Consent for CKYC Data Sharing <span className="text-destructive">*</span>
                  </Label>
                </div>
                {errors.consentDataSharing && <p className="text-sm text-destructive">{errors.consentDataSharing.message}</p>}

                <div className="flex items-start gap-2">
                  <Controller
                    name="declarationAccuracy"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className={errors.declarationAccuracy ? 'border-destructive' : ''}
                      />
                    )}
                  />
                  <Label className="font-normal">
                    Declaration of Information Accuracy <span className="text-destructive">*</span>
                  </Label>
                </div>
                {errors.declarationAccuracy && <p className="text-sm text-destructive">{errors.declarationAccuracy.message}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleSubmit(onSaveDraft)}
              disabled={isSaving}
              className="sm:flex-1"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save as Draft'}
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
