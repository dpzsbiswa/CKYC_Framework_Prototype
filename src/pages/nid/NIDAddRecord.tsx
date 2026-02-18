import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Clock, Database } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { nidApi } from '@/api/endpoints';

const navItems = [
  { label: 'All Records', href: '/nid/records', icon: Database },
  { label: 'Add Record', href: '/nid/add', icon: Plus },
  { label: 'Check Activity Logs', href: '/nid/activity-logs', icon: Clock },
];

export default function NIDAddRecord() {
  const [nid, setNid] = useState('');
  const [form, setForm] = useState({ name: '', dob: '', email: '', contactNumber: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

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
    const inputValue = e.target.value;
    const formatted = formatNid(inputValue);
    setNid(formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate all fields
    if (!form.name || !form.dob || !form.email || !form.contactNumber) {
      toast({ 
        title: 'Validation Error', 
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      toast({
        title: 'Invalid Email',
        description: 'Please enter a valid email address',
        variant: 'destructive'
      });
      return;
    }

    // Validate contact number (should be 10 digits)
    const contactDigits = form.contactNumber.replace(/\D/g, '');
    if (contactDigits.length !== 10) {
      toast({
        title: 'Invalid Contact Number',
        description: 'Contact number must be 10 digits',
        variant: 'destructive'
      });
      return;
    }

    // Get the raw numeric value (without hyphens) for submission
    const digitsOnly = nid.replace(/\D/g, '');
    if (digitsOnly.length !== 10) {
      toast({ 
        title: 'Invalid NID', 
        description: 'NID must be 10 digits in format xxx-xxx-xxxx',
        variant: 'destructive'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Call API with correct field names (backend expects dob, not dateOfBirth)
      await nidApi.addRecord({
        nid: digitsOnly,
        name: form.name.trim(),
        dob: form.dob,
        email: form.email.trim(),
        contactNumber: contactDigits,
      } as any);

      toast({ 
        title: 'Record Added Successfully', 
        description: 'NID record has been stored securely (hash/encrypted).' 
      });
      
      // Clear form
      setNid('');
      setForm({ name: '', dob: '', email: '', contactNumber: '' });
      
      // Navigate to records page to see the newly added record
      setTimeout(() => {
        navigate('/nid/records');
      }, 1000);
    } catch (error: any) {
      console.error('Failed to add NID record:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to add NID record. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PortalLayout role="NID_ADMIN" navItems={navItems}>
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold">Add NID Record</h1>

        <Card>
          <CardHeader>
            <CardTitle>New NID Entry</CardTitle>
            <CardDescription>Add a new National ID record to the system</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>NID Number</Label>
                <Input
                  type="text"
                  placeholder="123-456-7890"
                  value={nid}
                  onChange={handleNidChange}
                  maxLength={12}
                />
                <p className="text-xs text-muted-foreground">Format: xxx-xxx-xxxx (10 digits)</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
                </div>
                <div className="space-y-2">
                  <Label>Date of Birth</Label>
                  <Input type="date" value={form.dob} onChange={e => setForm({...form, dob: e.target.value})} required />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Email Address</Label>
                  <Input 
                    type="email" 
                    placeholder="example@email.com"
                    value={form.email} 
                    onChange={e => setForm({...form, email: e.target.value})} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contact Number</Label>
                  <Input 
                    type="tel"
                    placeholder="9801234567"
                    value={form.contactNumber}
                    onChange={e => {
                      // Only allow digits
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setForm({...form, contactNumber: digits});
                    }}
                    required 
                    maxLength={10}
                  />
                  <p className="text-xs text-muted-foreground">10 digits (e.g., 9801234567)</p>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Adding Record...' : 'Add Record'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
