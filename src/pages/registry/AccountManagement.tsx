import { useState, useEffect, useCallback } from 'react';
import { 
  ClipboardList, 
  BarChart3, 
  Building2, 
  RefreshCw, 
  Landmark, 
  Users,
  Plus,
  Edit,
  Trash2,
  Search,
  X,
  CheckCircle,
  AlertCircle,
  UserPlus,
  Mail,
  Shield,
  Ban,
  Unlock,
  Clock
} from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { registryApi } from '@/api/endpoints';
import { useToast } from '@/hooks/use-toast';
import { formatDateTime } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface Account {
  id: string;
  email: string;
  name: string;
  role: 'REPORTING_ENTITY' | 'BFI' | 'CUSTOMER';
  createdAt: string;
  isActive: boolean;
  isBlocked?: boolean;
  blockRemarks?: string | null;
  profile?: {
    fullName: string;
    nidMasked: string;
    dob: string;
    phone: string;
    address: string;
  } | null;
  statistics?: {
    applicationCount: number;
    latestApplicationStatus: string | null;
    hasKINIssued: boolean;
  } | null;
}

interface CreateAccountForm {
  email: string;
  password: string;
  name: string;
  role: 'REPORTING_ENTITY' | 'BFI';
  confirmPassword: string;
}

export default function AccountManagement() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [filteredAccounts, setFilteredAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [userCounts, setUserCounts] = useState({ reportingEntities: 0, bfi: 0, customers: 0 });
  const [activeTab, setActiveTab] = useState<'re' | 'bfi' | 'customers'>('re');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null);
  const [isBlockDialogOpen, setIsBlockDialogOpen] = useState(false);
  const [accountToBlock, setAccountToBlock] = useState<Account | null>(null);
  const [blockRemarks, setBlockRemarks] = useState('');
  const [isUnblockDialogOpen, setIsUnblockDialogOpen] = useState(false);
  const [accountToUnblock, setAccountToUnblock] = useState<Account | null>(null);
  const [unblockRemarks, setUnblockRemarks] = useState('');
  const [createForm, setCreateForm] = useState<CreateAccountForm>({
    email: '',
    password: '',
    name: '',
    role: 'REPORTING_ENTITY',
    confirmPassword: '',
  });

  // Dynamic nav items with counts
  const navItems = [
    { label: 'CKYC Registry', href: '/registry/dashboard', icon: ClipboardList },
    { label: `Reporting Entities (${userCounts.reportingEntities})`, href: '/registry/reporting-entities', icon: Building2 },
    { label: `Bank and Financial Institutions (${userCounts.bfi})`, href: '/registry/bfi', icon: Landmark },
    { label: 'Account Management', href: '/registry/accounts', icon: Users },
    { label: 'CKYC Overall Report', href: '/registry/reports', icon: BarChart3 },
    { label: 'Activity Logs', href: '/registry/activity-logs', icon: Clock },
  ];

  const fetchUserCounts = useCallback(async () => {
    try {
      const response = await registryApi.getUserCounts();
      if (response.data) {
        setUserCounts({
          ...response.data,
          customers: response.data.customers || 0,
        });
      }
    } catch (error) {
      console.error('Failed to fetch user counts:', error);
    }
  }, []);

  const fetchAccounts = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      // Fetch accounts based on active tab
      let response;
      if (activeTab === 're') {
        response = await registryApi.getReportingEntities();
      } else if (activeTab === 'bfi') {
        response = await registryApi.getBFIUsers();
      } else {
        // Try to fetch customers, but handle if endpoint doesn't exist yet
        try {
          response = await registryApi.getCustomers();
        } catch (err: any) {
          // If endpoint doesn't exist, return empty array
          if (err.response?.status === 404 || err.message?.includes('404')) {
            response = { data: [] };
          } else {
            throw err;
          }
        }
      }

      const fetchedAccounts = (response.data || []).map((item: any) => ({
        id: item.id,
        email: item.email,
        name: item.name || 'N/A',
        role: activeTab === 're' ? 'REPORTING_ENTITY' : activeTab === 'bfi' ? 'BFI' : 'CUSTOMER',
        createdAt: item.createdAt,
        isActive: item.isActive !== false, // Default to true if not specified
        isBlocked: item.isBlocked || false,
        blockRemarks: item.blockRemarks || null,
        // Customer-specific fields
        profile: item.profile || null,
        statistics: item.statistics || null,
      }));

      setAccounts(fetchedAccounts);
    } catch (error: any) {
      console.error('Failed to fetch accounts:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch accounts',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTab, toast]);

  useEffect(() => {
    fetchAccounts();
    fetchUserCounts();
  }, [fetchAccounts, fetchUserCounts]);

  // Filter accounts based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredAccounts(accounts);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredAccounts(
        accounts.filter(
          (account) =>
            account.email.toLowerCase().includes(query) ||
            account.name.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, accounts]);

  const handleCreateAccount = async () => {
    // Validation
    if (!createForm.email || !createForm.password || !createForm.name) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    if (createForm.password !== createForm.confirmPassword) {
      toast({
        title: 'Validation Error',
        description: 'Passwords do not match',
        variant: 'destructive',
      });
      return;
    }

    if (createForm.password.length < 8) {
      toast({
        title: 'Validation Error',
        description: 'Password must be at least 8 characters long',
        variant: 'destructive',
      });
      return;
    }

    try {
      await registryApi.createAccount({
        email: createForm.email,
        password: createForm.password,
        name: createForm.name,
        role: createForm.role,
      });

      toast({
        title: 'Success',
        description: `${createForm.role === 'REPORTING_ENTITY' ? 'Reporting Entity' : 'BFI'} account created successfully`,
      });

      setIsCreateDialogOpen(false);
      setCreateForm({
        email: '',
        password: '',
        name: '',
        role: 'REPORTING_ENTITY',
        confirmPassword: '',
      });
      fetchAccounts(true);
      fetchUserCounts();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create account',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (!accountToDelete) return;

    try {
      await registryApi.deleteAccount(accountToDelete.id);
      toast({
        title: 'Success',
        description: 'Account deleted successfully',
      });
      setIsDeleteDialogOpen(false);
      setAccountToDelete(null);
      fetchAccounts(true);
      fetchUserCounts();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete account',
        variant: 'destructive',
      });
    }
  };

  const handleBlockAccount = async () => {
    if (!accountToBlock || !blockRemarks.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please provide remarks for blocking the account',
        variant: 'destructive',
      });
      return;
    }

    try {
      await registryApi.blockAccount(accountToBlock.id, blockRemarks);
      toast({
        title: 'Success',
        description: 'Account blocked successfully',
      });
      setIsBlockDialogOpen(false);
      setAccountToBlock(null);
      setBlockRemarks('');
      fetchAccounts(true);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to block account',
        variant: 'destructive',
      });
    }
  };

  const handleUnblockAccount = async () => {
    if (!accountToUnblock || !unblockRemarks.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please provide remarks for unblocking the account',
        variant: 'destructive',
      });
      return;
    }

    try {
      await registryApi.unblockAccount(accountToUnblock.id, unblockRemarks);
      toast({
        title: 'Success',
        description: 'Account unblocked successfully',
      });
      setIsUnblockDialogOpen(false);
      setAccountToUnblock(null);
      setUnblockRemarks('');
      fetchAccounts(true);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to unblock account',
        variant: 'destructive',
      });
    }
  };

  const getRoleBadge = (role: string) => {
    if (role === 'REPORTING_ENTITY') {
      return <Badge variant="outline" className="text-primary">Reporting Entity</Badge>;
    } else if (role === 'BFI') {
      return <Badge variant="outline" className="text-black">BFI</Badge>;
    } else {
      return <Badge variant="outline">Customer</Badge>;
    }
  };

  if (isLoading) {
    return (
      <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading accounts...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Account Management</h1>
            <p className="text-muted-foreground">
              Manage accounts for Reporting Entities, BFIs, and Customers
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchAccounts(true);
                fetchUserCounts();
              }}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            {(activeTab === 're' || activeTab === 'bfi') && (
              <Button
                size="sm"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Account
              </Button>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
            <CardDescription>
              {activeTab === 're' && `Total Reporting Entities: ${accounts.length}`}
              {activeTab === 'bfi' && `Total BFIs: ${accounts.length}`}
              {activeTab === 'customers' && `Total Customers: ${accounts.length}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 're' | 'bfi' | 'customers')}>
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="re">
                  <Building2 className="h-4 w-4 mr-2" />
                  Reporting Entities ({userCounts.reportingEntities})
                </TabsTrigger>
                <TabsTrigger value="bfi">
                  <Landmark className="h-4 w-4 mr-2" />
                  BFIs ({userCounts.bfi})
                </TabsTrigger>
                <TabsTrigger value="customers">
                  <Users className="h-4 w-4 mr-2" />
                  Customers ({userCounts.customers})
                </TabsTrigger>
              </TabsList>

              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by email or name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                  {searchQuery && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
                      onClick={() => setSearchQuery('')}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <TabsContent value={activeTab} className="mt-0">
                {filteredAccounts.length === 0 ? (
                  <div className="text-center py-12">
                    {activeTab === 're' && <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />}
                    {activeTab === 'bfi' && <Landmark className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />}
                    {activeTab === 'customers' && <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />}
                    <p className="text-muted-foreground mb-4">
                      {searchQuery ? 'No accounts found matching your search' : 'No accounts found'}
                    </p>
                    {!searchQuery && activeTab !== 'customers' && (
                      <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Create First Account
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Role</TableHead>
                          {activeTab === 'customers' && <TableHead>KYC Status</TableHead>}
                          <TableHead>Status</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAccounts.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell className="font-medium">{account.name}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                                {account.email}
                              </div>
                            </TableCell>
                            <TableCell>{getRoleBadge(account.role)}</TableCell>
                            {activeTab === 'customers' && (
                              <TableCell>
                                {account.statistics?.hasKINIssued ? (
                                  <Badge variant="outline" className="text-success border-success">
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Verified
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-muted-foreground">
                                    <AlertCircle className="h-3 w-3 mr-1" />
                                    Unverified
                                  </Badge>
                                )}
                              </TableCell>
                            )}
                            <TableCell>
                              {account.isBlocked ? (
                                <div className="flex flex-col gap-1">
                                  <Badge variant="outline" className="text-destructive border-destructive w-fit">
                                    <Ban className="h-3 w-3 mr-1" />
                                    Blocked
                                  </Badge>
                                  {account.blockRemarks && (
                                    <span className="text-xs text-muted-foreground max-w-xs truncate" title={account.blockRemarks}>
                                      {account.blockRemarks}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <Badge variant="outline" className="text-success border-success">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Active
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>{formatDateTime(account.createdAt)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                {account.isBlocked ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setAccountToUnblock(account);
                                      setIsUnblockDialogOpen(true);
                                    }}
                                    title="Unblock Account"
                                    className="text-success hover:text-success"
                                  >
                                    <Unlock className="h-4 w-4" />
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setAccountToBlock(account);
                                      setBlockRemarks('');
                                      setIsBlockDialogOpen(true);
                                    }}
                                    title="Block Account"
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <Ban className="h-4 w-4" />
                                  </Button>
                                )}
                                {activeTab !== 'customers' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setAccountToDelete(account);
                                      setIsDeleteDialogOpen(true);
                                    }}
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Create Account Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Create New Account
              </DialogTitle>
              <DialogDescription>
                Create a new account for {createForm.role === 'REPORTING_ENTITY' ? 'Reporting Entity' : 'BFI'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="role">Account Type</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={createForm.role === 'REPORTING_ENTITY' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1"
                    onClick={() => setCreateForm({ ...createForm, role: 'REPORTING_ENTITY' })}
                  >
                    <Building2 className="h-4 w-4 mr-2" />
                    Reporting Entity
                  </Button>
                  <Button
                    type="button"
                    variant={createForm.role === 'BFI' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1"
                    onClick={() => setCreateForm({ ...createForm, role: 'BFI' })}
                  >
                    <Landmark className="h-4 w-4 mr-2" />
                    BFI
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  placeholder="Organization or Full Name"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password *</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password *</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Re-enter password"
                  value={createForm.confirmPassword}
                  onChange={(e) => setCreateForm({ ...createForm, confirmPassword: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateAccount}>
                Create Account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Block Account Dialog */}
        <Dialog open={isBlockDialogOpen} onOpenChange={setIsBlockDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-destructive" />
                Block Account
              </DialogTitle>
              <DialogDescription>
                Block the account for <strong>{accountToBlock?.name}</strong> ({accountToBlock?.email}). 
                The user will not be able to login until the account is unblocked.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="remarks">Remarks *</Label>
                <Textarea
                  id="remarks"
                  placeholder="Enter the reason for blocking this account..."
                  value={blockRemarks}
                  onChange={(e) => setBlockRemarks(e.target.value)}
                  rows={4}
                />
                <p className="text-xs text-muted-foreground">
                  These remarks will be shown to the user when they try to login.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setIsBlockDialogOpen(false);
                setAccountToBlock(null);
                setBlockRemarks('');
              }}>
                Cancel
              </Button>
              <Button
                onClick={handleBlockAccount}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Block Account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Unblock Account Dialog */}
        <Dialog open={isUnblockDialogOpen} onOpenChange={setIsUnblockDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Unlock className="h-5 w-5 text-success" />
                Unblock Account
              </DialogTitle>
              <DialogDescription>
                Unblock the account for <strong>{accountToUnblock?.name}</strong> ({accountToUnblock?.email}). 
                The user will be able to login again after unblocking.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="unblockRemarks">Remarks *</Label>
                <Textarea
                  id="unblockRemarks"
                  placeholder="Enter the reason for unblocking this account..."
                  value={unblockRemarks}
                  onChange={(e) => setUnblockRemarks(e.target.value)}
                  rows={4}
                />
                <p className="text-xs text-muted-foreground">
                  Please provide remarks explaining why this account is being unblocked.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setIsUnblockDialogOpen(false);
                setAccountToUnblock(null);
                setUnblockRemarks('');
              }}>
                Cancel
              </Button>
              <Button
                onClick={handleUnblockAccount}
                className="bg-success text-success-foreground hover:bg-success/90"
              >
                Unblock Account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Account Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Account</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete the account for <strong>{accountToDelete?.name}</strong> ({accountToDelete?.email})?
                This action cannot be undone and will permanently remove the account from the system.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAccount}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </PortalLayout>
  );
}
