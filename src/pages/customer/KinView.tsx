import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Copy, AlertCircle, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { kinApi } from '@/api/endpoints';

export default function KinView() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [kin, setKin] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasViewed, setHasViewed] = useState(false);
  
  // Use ref to prevent double redemption (React StrictMode issue)
  const hasRedeemedRef = useRef(false);
  const currentTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setError('Invalid link. No token provided.');
      setIsLoading(false);
      return;
    }

    // Check if this is a different token or if we've already redeemed
    if (currentTokenRef.current === token && (hasRedeemedRef.current || kin)) {
      // Same token, already processed
      setIsLoading(false);
      return;
    }

    // If token changed, reset
    if (currentTokenRef.current !== token) {
      hasRedeemedRef.current = false;
      currentTokenRef.current = token;
    }

    // Prevent double redemption in React StrictMode
    if (hasRedeemedRef.current) {
      setIsLoading(false);
      return;
    }

    // Mark as redeeming immediately to prevent double calls
    hasRedeemedRef.current = true;
    redeemKinToken(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const redeemKinToken = async (token: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await kinApi.redeem(token);
      
      if (response.data && response.data.kin) {
        setKin(response.data.kin);
        setHasViewed(true);
        toast({
          title: 'KIN Retrieved',
          description: 'Your KYC Identification Number has been displayed. Please save it securely.',
        });
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to retrieve KIN';
      setError(errorMessage);
      // If token was already used, don't reset the ref so we don't try again
      if (errorMessage !== 'Token already used') {
        hasRedeemedRef.current = false; // Allow retry for other errors
      }
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (kin) {
      navigator.clipboard.writeText(kin);
      toast({
        title: 'Copied!',
        description: 'KIN has been copied to clipboard.',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Retrieving your KIN...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              Error
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
              <p className="text-sm">{error}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              This link may have expired, already been used, or is invalid. Please contact support if you believe this is an error.
            </p>
            <Button onClick={() => navigate('/')} className="w-full">
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-success/10 flex items-center justify-center">
            <CheckCircle className="h-8 w-8 text-success" />
          </div>
          <CardTitle className="text-2xl">Your KIN is Ready</CardTitle>
          <CardDescription>
            Your KYC Identification Number (KIN) has been issued
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {hasViewed && (
            <div className="p-4 rounded-lg bg-warning/10 border border-warning/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-warning mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-warning">Important Notice</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    This link can only be used once. You have already viewed your KIN. Please save it securely as you will not be able to access it through this link again.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Your KYC Identification Number (KIN)</label>
            <div className="relative">
              <div className="flex items-center gap-2 p-4 rounded-lg border-2 border-primary bg-primary/5">
                <Shield className="h-5 w-5 text-primary" />
                <code className="flex-1 text-2xl font-bold text-primary font-mono">{kin}</code>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={copyToClipboard}
                  className="shrink-0"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-muted">
            <p className="text-sm font-medium mb-2">What is a KIN?</p>
            <p className="text-sm text-muted-foreground">
              Your KYC Identification Number (KIN) is a unique identifier for your KYC profile in the Centralized KYC System. 
              You can use this number to share your verified KYC information with financial institutions and other authorized entities.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Important:</p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
              <li>Save your KIN in a secure location</li>
              <li>Do not share your KIN publicly</li>
              <li>You can use this KIN to retrieve your KYC information when needed</li>
              <li>This link will not work again after you close this page</li>
            </ul>
          </div>

          <Button onClick={() => navigate('/')} className="w-full" variant="outline">
            Return to Home
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
