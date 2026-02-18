import { useState, useEffect } from 'react';
import { Plus, Database, RefreshCw, Edit, Clock } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { nidApi } from '@/api/endpoints';
import { formatDateTime } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const navItems = [
  { label: 'All Records', href: '/nid/records', icon: Database },
  { label: 'Add Record', href: '/nid/add', icon: Plus },
  { label: 'Check Activity Logs', href: '/nid/activity-logs', icon: Clock },
];

interface NIDRecord {
  id: string;
  nidMasked: string;
  name: string;
  dob: string;
  email: string;
  contactNumber: string;
  createdAt: string;
}

export default function NIDRecords() {
  const [records, setRecords] = useState<NIDRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editingRecord, setEditingRecord] = useState<NIDRecord | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', dob: '', email: '', contactNumber: '' });
  const { toast } = useToast();

  useEffect(() => {
    fetchRecords();
  }, []);

  const fetchRecords = async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      const response = await nidApi.getAllRecords();
      setRecords(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch NID records:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to load NID records',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleEditClick = (record: NIDRecord) => {
    setEditingRecord(record);
    setEditForm({
      name: record.name,
      dob: record.dob,
      email: record.email,
      contactNumber: record.contactNumber || '',
    });
    setIsEditDialogOpen(true);
  };

  const handleEditSave = async () => {
    if (!editingRecord) return;

    // Validate form
    if (!editForm.name || !editForm.dob || !editForm.email || !editForm.contactNumber) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editForm.email)) {
      toast({
        title: 'Invalid Email',
        description: 'Please enter a valid email address',
        variant: 'destructive',
      });
      return;
    }

    // Validate contact number (should be 10 digits)
    const contactDigits = editForm.contactNumber.replace(/\D/g, '');
    if (contactDigits.length !== 10) {
      toast({
        title: 'Invalid Contact Number',
        description: 'Contact number must be 10 digits',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);
    try {
      await nidApi.updateRecord(editingRecord.id, {
        name: editForm.name.trim(),
        dob: editForm.dob,
        email: editForm.email.trim(),
        contactNumber: contactDigits,
      });

      toast({
        title: 'Success',
        description: 'NID record updated successfully',
      });

      setIsEditDialogOpen(false);
      setEditingRecord(null);
      fetchRecords(true); // Refresh records silently
    } catch (error: any) {
      console.error('Failed to update NID record:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update NID record',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };


  if (isLoading) {
    return (
      <PortalLayout role="NID_ADMIN" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Database className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading NID records...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="NID_ADMIN" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">All NID Records</h1>
            <p className="text-muted-foreground">View and manage all National ID records in the system</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchRecords(true)}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>NID Records Database</CardTitle>
            <CardDescription>
              Total records: {records.length}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <div className="text-center py-12">
                <Database className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground mb-4">No NID records found</p>
                <p className="text-sm text-muted-foreground">Add your first NID record to get started</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>NID (Masked)</TableHead>
                      <TableHead>Full Name</TableHead>
                      <TableHead>Date of Birth</TableHead>
                      <TableHead>Email Address</TableHead>
                      <TableHead>Contact Number</TableHead>
                      <TableHead>Created At</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-mono">{record.nidMasked}</TableCell>
                        <TableCell>{record.name}</TableCell>
                        <TableCell>{record.dob}</TableCell>
                        <TableCell className="max-w-xs truncate" title={record.email}>
                          {record.email}
                        </TableCell>
                        <TableCell className="font-mono">{record.contactNumber || 'N/A'}</TableCell>
                        <TableCell>{formatDateTime(record.createdAt)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditClick(record)}
                            className="h-8 w-8 p-0"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit NID Record</DialogTitle>
            <DialogDescription>
              Update the record details. NID number cannot be changed.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-nid">NID (Masked)</Label>
              <Input
                id="edit-nid"
                value={editingRecord?.nidMasked || ''}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name">Full Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="Enter full name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-dob">Date of Birth <span className="text-destructive">*</span></Label>
              <Input
                id="edit-dob"
                type="date"
                value={editForm.dob}
                onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email Address <span className="text-destructive">*</span></Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  placeholder="example@email.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-contact">Contact Number <span className="text-destructive">*</span></Label>
                <Input
                  id="edit-contact"
                  type="tel"
                  value={editForm.contactNumber}
                  onChange={(e) => {
                    // Only allow digits
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setEditForm({ ...editForm, contactNumber: digits });
                  }}
                  placeholder="9801234567"
                  maxLength={10}
                />
                <p className="text-xs text-muted-foreground">10 digits</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsEditDialogOpen(false);
                setEditingRecord(null);
              }}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleEditSave} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </PortalLayout>
  );
}
