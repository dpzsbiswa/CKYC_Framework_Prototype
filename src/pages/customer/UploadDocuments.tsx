import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, Plus, Clock, Upload, FileCheck, AlertTriangle, X, Check } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { MaskedText } from '@/components/MaskedText';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { applicationApi } from '@/api/endpoints';

// Dynamic nav items based on KIN status
const getNavItems = (hasKinIssued: boolean) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  ...(hasKinIssued ? [] : [{ label: 'New Application', href: '/customer/application/new', icon: Plus }]),
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

interface UploadedFile {
  name: string;
  type: 'NID' | 'SECONDARY';
  status: 'uploading' | 'processing' | 'completed' | 'error';
  ocrResults?: {
    extractedName?: string;
    extractedDob?: string;
    extractedNidMasked?: string;
    confidence: number;
    mismatches: string[];
  };
}

export default function UploadDocuments() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [hasKinIssued, setHasKinIssued] = useState(false);
  const nidInputRef = useRef<HTMLInputElement>(null);
  const secondaryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkKinStatus();
  }, []);

  const checkKinStatus = async () => {
    try {
      const response = await applicationApi.getMyApplications();
      const applications = response.data || [];
      const hasKin = applications.some((app: any) => app.status === 'KIN_ISSUED');
      setHasKinIssued(hasKin);
    } catch (error) {
      console.error('Failed to check KIN status:', error);
    }
  };

  const handleFileSelect = async (file: File, type: 'NID' | 'SECONDARY') => {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload a JPG, PNG, or PDF file.',
        variant: 'destructive',
      });
      return;
    }

    // Reset the file input so the same file can be selected again
    const inputRef = type === 'NID' ? nidInputRef.current : secondaryInputRef.current;
    if (inputRef) {
      inputRef.value = '';
    }

    // Check if this type already exists
    const existingIndex = files.findIndex(f => f.type === type);
    
    const newFile: UploadedFile = {
      name: file.name,
      type,
      status: 'uploading',
    };

    if (existingIndex >= 0) {
      setFiles(prev => prev.map((f, i) => i === existingIndex ? newFile : f));
    } else {
      setFiles(prev => [...prev, newFile]);
    }

    // Simulate upload and OCR processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setFiles(prev => prev.map(f => 
      f.type === type && f.name === file.name ? { ...f, status: 'processing' as const } : f
    ));

    await new Promise(resolve => setTimeout(resolve, 2000));

    // Simulate OCR results
    const mockOcrResults = {
      extractedName: 'Demo Customer',
      extractedDob: '1990-01-15',
      extractedNidMasked: '******7890',
      confidence: type === 'NID' ? 0.95 : 0.88,
      mismatches: type === 'NID' ? [] : ['Low confidence on secondary document'],
    };

    setFiles(prev => prev.map(f => 
      f.type === type && f.name === file.name ? { 
        ...f, 
        status: 'completed' as const,
        ocrResults: mockOcrResults 
      } : f
    ));

    toast({
      title: 'Document uploaded',
      description: `${type === 'NID' ? 'NID' : 'Secondary document'} has been processed.`,
    });
  };

  const handleDrop = (e: React.DragEvent, type: 'NID' | 'SECONDARY') => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file, type);
  };

  const handleContinue = () => {
    const nidDoc = files.find(f => f.type === 'NID' && f.status === 'completed');
    if (!nidDoc) {
      toast({
        title: 'NID Required',
        description: 'Please upload your NID document before continuing.',
        variant: 'destructive',
      });
      return;
    }
    navigate('/customer/status');
    toast({
      title: 'Documents submitted',
      description: 'Your documents have been submitted for verification.',
    });
  };

  const removeFile = (type: 'NID' | 'SECONDARY') => {
    setFiles(prev => prev.filter(f => f.type !== type));
  };

  const nidFile = files.find(f => f.type === 'NID');
  const secondaryFile = files.find(f => f.type === 'SECONDARY');
  const navItems = getNavItems(hasKinIssued);

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">Upload Documents</h1>
          <p className="text-muted-foreground">
            Application ID: {id} • Upload your identity documents for verification
          </p>
        </div>

        {/* NID Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              National ID Document
              <Badge variant="destructive" className="ml-2">Required</Badge>
            </CardTitle>
            <CardDescription>
              Upload a clear photo or scan of your National ID card
            </CardDescription>
          </CardHeader>
          <CardContent>
            <input
              ref={nidInputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleFileSelect(e.target.files[0], 'NID');
                }
              }}
            />
            {nidFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-3">
                    <FileCheck className={cn(
                      "h-8 w-8",
                      nidFile.status === 'completed' ? 'text-success' : 
                      nidFile.status === 'error' ? 'text-destructive' : 'text-muted-foreground'
                    )} />
                    <div>
                      <p className="font-medium">{nidFile.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {nidFile.status === 'uploading' && 'Uploading...'}
                        {nidFile.status === 'processing' && 'Processing OCR...'}
                        {nidFile.status === 'completed' && 'Processed successfully'}
                        {nidFile.status === 'error' && 'Processing failed'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => nidInputRef.current?.click()}
                      disabled={nidFile.status === 'uploading' || nidFile.status === 'processing'}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Replace
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFile('NID')}
                      disabled={nidFile.status === 'uploading' || nidFile.status === 'processing'}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {nidFile.status === 'completed' && nidFile.ocrResults && (
                  <div className="p-4 rounded-lg border bg-success/5 border-success/20">
                    <h4 className="font-medium text-success mb-3 flex items-center gap-2">
                      <Check className="h-4 w-4" />
                      OCR Results
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Extracted Name</p>
                        <p className="font-medium">{nidFile.ocrResults.extractedName}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Date of Birth</p>
                        <p className="font-medium">{nidFile.ocrResults.extractedDob}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">NID (Masked)</p>
                        <MaskedText value={nidFile.ocrResults.extractedNidMasked || ''} />
                      </div>
                      <div>
                        <p className="text-muted-foreground">Confidence</p>
                        <Badge variant={nidFile.ocrResults.confidence >= 0.9 ? 'success' : 'warning'}>
                          {(nidFile.ocrResults.confidence * 100).toFixed(0)}%
                        </Badge>
                      </div>
                    </div>
                    {nidFile.ocrResults.mismatches.length > 0 && (
                      <div className="mt-4 p-3 rounded bg-warning/10 border border-warning/20">
                        <p className="text-sm font-medium text-warning flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4" />
                          Potential Issues
                        </p>
                        <ul className="mt-2 text-sm text-warning/80 list-disc list-inside">
                          {nidFile.ocrResults.mismatches.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div
                className={cn(
                  "border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer",
                  isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                )}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => handleDrop(e, 'NID')}
                onClick={() => nidInputRef.current?.click()}
              >
                <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                <p className="font-medium mb-1">Drop your NID here or click to upload</p>
                <p className="text-sm text-muted-foreground">JPG, PNG or PDF up to 10MB</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Secondary Document Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Secondary Document
              <Badge variant="secondary" className="ml-2">Optional</Badge>
            </CardTitle>
            <CardDescription>
              Upload additional identity document (Passport, Driving License, etc.)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <input
              ref={secondaryInputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleFileSelect(e.target.files[0], 'SECONDARY');
                }
              }}
            />
            {secondaryFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-3">
                    <FileCheck className={cn(
                      "h-8 w-8",
                      secondaryFile.status === 'completed' ? 'text-success' : 
                      secondaryFile.status === 'error' ? 'text-destructive' : 'text-muted-foreground'
                    )} />
                    <div>
                      <p className="font-medium">{secondaryFile.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {secondaryFile.status === 'uploading' && 'Uploading...'}
                        {secondaryFile.status === 'processing' && 'Processing OCR...'}
                        {secondaryFile.status === 'completed' && 'Processed successfully'}
                        {secondaryFile.status === 'error' && 'Processing failed'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => secondaryInputRef.current?.click()}
                      disabled={secondaryFile.status === 'uploading' || secondaryFile.status === 'processing'}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Replace
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFile('SECONDARY')}
                      disabled={secondaryFile.status === 'uploading' || secondaryFile.status === 'processing'}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {secondaryFile.status === 'completed' && secondaryFile.ocrResults && (
                  <div className="p-4 rounded-lg border bg-muted/30">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <Check className="h-4 w-4 text-success" />
                      OCR Results
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Confidence</p>
                        <Badge variant={secondaryFile.ocrResults.confidence >= 0.9 ? 'success' : 'warning'}>
                          {(secondaryFile.ocrResults.confidence * 100).toFixed(0)}%
                        </Badge>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={cn(
                  "border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer",
                  "border-muted-foreground/25 hover:border-primary/50"
                )}
                onClick={() => secondaryInputRef.current?.click()}
              >
                <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                <p className="font-medium mb-1">Drop secondary document or click to upload</p>
                <p className="text-sm text-muted-foreground">JPG, PNG or PDF up to 10MB</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => navigate('/customer/dashboard')}>
            Save & Exit
          </Button>
          <Button onClick={handleContinue} disabled={!nidFile || nidFile.status !== 'completed'}>
            Continue to Status
          </Button>
        </div>
      </div>
    </PortalLayout>
  );
}
