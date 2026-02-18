import { useState, useEffect } from 'react';
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, Eye, EyeOff, Info, Building2, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/auth/AuthContext';
import { getRedirectPath } from '@/utils/constants';
import { DEMO_ACCOUNTS } from '@/utils/constants';
import { UserRole } from '@/types';
import { useToast } from '@/hooks/use-toast';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  role: z.enum(['BFI', 'REPORTING_ENTITY', 'REGISTRY_ADMIN'], {
    required_error: 'Please select a role',
  }),
});

type LoginFormData = z.infer<typeof loginSchema>;

const ROLE_OPTIONS = [
  { value: 'BFI' as UserRole, label: 'BFI (Bank/Financial Institution)', icon: Landmark },
  { value: 'REPORTING_ENTITY' as UserRole, label: 'Reporting Entity', icon: Building2 },
  { value: 'REGISTRY_ADMIN' as UserRole, label: 'CKYC Registry Admin', icon: Shield },
];

export default function AdminLogin() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      role: 'BFI',
    },
  });

  const selectedRole = watch('role') || 'BFI';

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await login(data.email, data.password);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        
        // Verify user has the selected role
        if (user.role !== data.role) {
          toast({
            title: 'Access Denied',
            description: `This login is for ${data.role}. Your account is for ${user.role}.`,
            variant: 'destructive',
          });
          setIsLoading(false);
          localStorage.removeItem('auth_token');
          localStorage.removeItem('user');
          return;
        }
        
        navigate(getRedirectPath(user.role));
      } else {
        navigate('/');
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
    // Auto-detect role from email
    if (email.includes('bfi')) {
      setValue('role', 'BFI');
    } else if (email.includes('re01.user') || email.includes('re.user')) {
      setValue('role', 'REPORTING_ENTITY');
    } else if (email.includes('registry')) {
      setValue('role', 'REGISTRY_ADMIN');
    }
  };

  // Filter demo accounts by selected role
  const filteredDemoAccounts = DEMO_ACCOUNTS.filter(account => {
    if (selectedRole === 'BFI') {
      return account.email.includes('bfi');
    } else if (selectedRole === 'REPORTING_ENTITY') {
      return account.email.includes('re01.user') || account.email.includes('re.user');
    } else if (selectedRole === 'REGISTRY_ADMIN') {
      return account.email.includes('registry');
    }
    return false;
  });

  const selectedRoleOption = ROLE_OPTIONS.find(r => r.value === selectedRole);

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold">CKYC Nepal</h1>
              <p className="text-xs text-muted-foreground">Admin Portal</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold mb-2">Sign in to Admin Portal</h2>
          <p className="text-muted-foreground mb-8">
            Access the CKYC system administration portal
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="role">Select Role</Label>
              <Controller
                name="role"
                control={control}
                render={({ field }) => {
                  const Icon = ROLE_OPTIONS.find(o => o.value === field.value)?.icon || Shield;
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        setValue('role', value as UserRole, { shouldValidate: true });
                      }}
                    >
                      <SelectTrigger id="role" className={errors.role ? 'border-destructive' : ''}>
                        <SelectValue placeholder="Select your role" />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((option) => {
                          const OptionIcon = option.icon;
                          return (
                            <SelectItem key={option.value} value={option.value}>
                              <div className="flex items-center gap-2">
                                <OptionIcon className="h-4 w-4" />
                                <span>{option.label}</span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
              {errors.role && (
                <p className="text-sm text-destructive">{errors.role.message}</p>
              )}
            </div>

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

          {/* Demo accounts */}
          {filteredDemoAccounts.length > 0 && (
            <div className="mt-8 p-4 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-info" />
                <p className="text-sm font-medium">Demo Accounts</p>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Click any email to auto-fill. Password: <code className="bg-muted px-1 py-0.5 rounded">demo123</code>
              </p>
              <div className="space-y-1">
                {filteredDemoAccounts.map((account) => (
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
            CKYC Admin Portal
          </h3>
          <p className="text-primary-foreground/80 mb-8">
            Manage KYC applications, verify identities, and access the central registry.
          </p>
          <div className="space-y-4">
            {selectedRoleOption && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-primary-foreground/10">
                {(() => {
                  const Icon = selectedRoleOption.icon;
                  return <Icon className="h-5 w-5" />;
                })()}
                <span className="text-sm font-medium">{selectedRoleOption.label}</span>
              </div>
            )}
            {[
              'Verify customer applications',
              'Access KYC registry data',
              'Manage reporting entities',
              'Generate compliance reports',
            ].map((item, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                  <Shield className="h-3 w-3" />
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
