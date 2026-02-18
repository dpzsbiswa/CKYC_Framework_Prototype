import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Eye, EyeOff, ArrowLeft, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthContext';
import { getRedirectPath } from '@/utils/constants';
import { DEMO_ACCOUNTS } from '@/utils/constants';
import { useToast } from '@/hooks/use-toast';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function CustomerLogin() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await login(data.email, data.password);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        
        // Verify user is a customer
        if (user.role !== 'CUSTOMER') {
          toast({
            title: 'Access Denied',
            description: 'This portal is for customers only.',
            variant: 'destructive',
          });
          setIsLoading(false);
          localStorage.removeItem('auth_token');
          localStorage.removeItem('user');
          return;
        }
        
        navigate(getRedirectPath(user.role));
      } else {
        navigate('/customer/dashboard');
      }
      toast({
        title: 'Welcome back!',
        description: 'You have successfully logged in.',
      });
    } catch (error: any) {
      console.error('Login error in component:', error);
      const errorMessage = error?.message || 'Invalid email or password. Use demo123 for demo accounts.';
      toast({
        title: 'Login failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoClick = (email: string) => {
    setValue('email', email);
    setValue('password', 'demo123');
  };

  // Filter only customer demo accounts
  const customerDemoAccounts = DEMO_ACCOUNTS.filter(account => 
    account.email.includes('customer')
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Link 
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <User className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold">CKYC Nepal</h1>
              <p className="text-xs text-muted-foreground">Customer Portal</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold mb-2">Sign in to Customer Portal</h2>
          <p className="text-muted-foreground mb-8">
            Access your KYC application status and submit new applications
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                {...register('email')}
                className={errors.email ? 'border-destructive' : ''}
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  {...register('password')}
                  className={errors.password ? 'border-destructive pr-10' : 'pr-10'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              New customer?{' '}
              <Link to="/customer/register" className="text-primary hover:underline font-medium">
                Register for CKYC
              </Link>
            </p>
          </div>

          {/* Demo accounts */}
          {customerDemoAccounts.length > 0 && (
            <div className="mt-8 p-4 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-info" />
                <p className="text-sm font-medium">Demo Account</p>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Click email to auto-fill. Password: <code className="bg-muted px-1 py-0.5 rounded">demo123</code>
              </p>
              <div className="space-y-1">
                {customerDemoAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => handleDemoClick(account.email)}
                    className="w-full text-left px-2 py-1.5 text-xs rounded hover:bg-muted transition-colors flex justify-between items-center group"
                  >
                    <span className="font-mono text-primary">{account.email}</span>
                    <span className="text-muted-foreground group-hover:text-foreground">{account.role}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right side - Decorative */}
      <div className="hidden lg:flex lg:flex-1 bg-gradient-to-br from-primary via-primary/90 to-secondary items-center justify-center p-12">
        <div className="max-w-md text-primary-foreground">
          <h3 className="text-3xl font-bold mb-6">
            Customer KYC Portal
          </h3>
          <p className="text-primary-foreground/80 mb-8">
            Submit your KYC application once and use it across all financial institutions in Nepal.
          </p>
          <div className="space-y-4">
            {[
              'Submit KYC application online',
              'Track application status in real-time',
              'Access services at all BFIs instantly',
              'Secure and encrypted data storage',
            ].map((item, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                  <User className="h-3 w-3" />
                </div>
                <span className="text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
