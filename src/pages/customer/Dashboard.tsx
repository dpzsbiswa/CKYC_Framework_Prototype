import { useState, useEffect } from 'react';
import { 
  FileText, 
  Calendar, 
  CheckCircle, 
  Clock, 
  Plus,
  ArrowRight,
  AlertCircle,
  Edit,
  Trash2,
  Save
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PortalLayout } from '@/layouts/PortalLayout';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/auth/AuthContext';
import { Application, ApplicationStatus } from '@/types';
import { applicationApi } from '@/api/endpoints';
import { useToast } from '@/hooks/use-toast';
import { formatDateTime } from '@/utils/masking';

// Dynamic nav items based on KIN status and pending applications
const getNavItems = (hasKinIssued: boolean, hasStartedApplication: boolean = false) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  ...(hasKinIssued || hasStartedApplication ? [] : [{ label: 'New Application', href: '/customer/application/new', icon: Plus }]),
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

interface ApplicationListItem {
  id: string;
  status: ApplicationStatus;
  appointmentDate?: string;
  createdAt: string;
  updatedAt: string;
  nidMasked?: string;
  fullName?: string;
  documentCount?: number;
}

export default function CustomerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [applications, setApplications] = useState<ApplicationListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // Persist hasKinIssued state - once true, it never goes back to false
  const [hasKinIssued, setHasKinIssued] = useState(false);

  useEffect(() => {
    fetchApplications();
    
    // Auto-refresh every 60 seconds (increased from 30 to reduce rate limit issues)
    // Only refresh when tab is visible
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchApplications();
      }
    };
    
    const interval = setInterval(() => {
      // Only refresh if tab is visible
      if (document.visibilityState === 'visible') {
        fetchApplications();
      }
    }, 60000); // 60 seconds instead of 30

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const fetchApplications = async () => {
    try {
      setIsLoading(true);
      const response = await applicationApi.getMyApplications();
      const fetchedApplications = response.data || [];
      setApplications(fetchedApplications);
      
      // Check if any application has KIN_ISSUED status
      // Once KIN is issued, it should never be reset to false
      const hasKin = fetchedApplications.some((app: ApplicationListItem) => app.status === 'KIN_ISSUED');
      if (hasKin) {
        setHasKinIssued(true);
      }
    } catch (error) {
      console.error('Failed to fetch applications:', error);
      // Don't clear applications on error to prevent flickering
      // Keep existing applications state to maintain hasKinIssued check
    } finally {
      setIsLoading(false);
    }
  };

  const handleDiscardDraft = async (draftId: string) => {
    if (!confirm('Are you sure you want to discard this draft? This action cannot be undone.')) {
      return;
    }
    try {
      await applicationApi.delete(draftId);
      toast({
        title: 'Draft discarded',
        description: 'Your draft has been deleted.',
      });
      fetchApplications();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to discard draft',
        variant: 'destructive',
      });
    }
  };

  const draftApp = applications.find(app => app.status === 'DRAFT');
  const rejectedByReApp = applications.find(app => app.status === 'REJECTED_BY_RE');
  const rejectedByRegistryApp = applications.find(app => app.status === 'REJECTED');
  // Latest non-draft application (includes rejected statuses)
  const submittedApp = rejectedByReApp || rejectedByRegistryApp || applications.find(app => app.status !== 'DRAFT');
  // If no non-draft app, get the most recent one (could be draft)
  const latestApp = submittedApp || draftApp || applications[0];

  const hasStartedApplication = applications.length > 0;
  const canCreateNewApplication = !hasKinIssued && !hasStartedApplication;
  
  // hasKinIssued is now a persistent state that never resets to false once true
  const navItems = getNavItems(hasKinIssued, hasStartedApplication);

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="space-y-6 animate-fade-in">
        {/* Welcome Header */}
        <div>
          <h1 className="text-2xl font-bold">Welcome back, {user?.name || 'Customer'}!</h1>
          <p className="text-muted-foreground">Manage your CKYC applications and track verification status</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Application Status"
            value={
              latestApp
                ? latestApp.status === 'DRAFT'
                  ? 'Draft'
                  : latestApp.status === 'REJECTED' || latestApp.status === 'REJECTED_BY_RE'
                  ? 'Rejected'
                  : latestApp.status === 'SUBMITTED'
                  ? 'Submitted'
                  : latestApp.status === 'RE_VERIFIED'
                  ? 'Verified'
                  : latestApp.status === 'SENT_TO_REGISTRY'
                  ? 'At Registry'
                  : latestApp.status === 'KIN_ISSUED'
                  ? 'KIN Issued'
                  : 'In Progress'
                : 'No Application'
            }
            subtitle={latestApp ? `ID: ${latestApp.id}` : 'Start your application'}
            icon={FileText}
            variant={
              latestApp
                ? latestApp.status === 'KIN_ISSUED'
                  ? 'success'
                  : latestApp.status === 'RE_VERIFIED' || latestApp.status === 'SENT_TO_REGISTRY'
                  ? 'primary'
                  : 'default'
                : 'default'
            }
          />
          <StatCard
            title="Appointment"
            value={latestApp?.appointmentDate ? new Date(latestApp.appointmentDate).toLocaleDateString() : 'Not Scheduled'}
            subtitle={latestApp?.appointmentDate ? 'Scheduled' : 'Select a reporting entity'}
            icon={Calendar}
            variant={latestApp?.appointmentDate ? 'success' : 'default'}
          />
          <StatCard
            title="Verification"
            value={
              latestApp?.status === 'RE_VERIFIED' || latestApp?.status === 'SENT_TO_REGISTRY' || latestApp?.status === 'KIN_ISSUED'
                ? 'Completed'
                : latestApp?.status === 'SUBMITTED'
                ? 'In Progress'
                : 'Pending'
            }
            subtitle={
              latestApp?.status === 'RE_VERIFIED' || latestApp?.status === 'SENT_TO_REGISTRY' || latestApp?.status === 'KIN_ISSUED'
                ? 'RE verified'
                : latestApp?.status === 'SUBMITTED'
                ? 'Awaiting RE verification'
                : 'Not started'
            }
            icon={CheckCircle}
            variant={
              latestApp?.status === 'RE_VERIFIED' || latestApp?.status === 'SENT_TO_REGISTRY' || latestApp?.status === 'KIN_ISSUED'
                ? 'success'
                : latestApp?.status === 'SUBMITTED'
                ? 'warning'
                : 'default'
            }
          />
          <StatCard
            title="KIN Status"
            value={
              latestApp?.status === 'KIN_ISSUED'
                ? 'Issued'
                : latestApp?.status === 'SENT_TO_REGISTRY'
                ? 'Processing'
                : 'Pending'
            }
            subtitle={
              latestApp?.status === 'KIN_ISSUED'
                ? 'Check your email'
                : latestApp?.status === 'SENT_TO_REGISTRY'
                ? 'Registry reviewing'
                : 'Not issued yet'
            }
            icon={AlertCircle}
            variant={
              latestApp?.status === 'KIN_ISSUED'
                ? 'success'
                : latestApp?.status === 'SENT_TO_REGISTRY'
                ? 'primary'
                : 'default'
            }
          />
        </div>

        {/* Update KYC Information - Only show if KIN is issued */}
        {hasKinIssued && (
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Edit className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium">Update KYC Information</h3>
                    <p className="text-sm text-muted-foreground">Update your KYC details after KIN has been issued</p>
                  </div>
                </div>
                <Button
                  onClick={() => navigate('/customer/update-kyc')}
                  className="shrink-0"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Update KYC
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Latest Application Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Latest Application</span>
                {latestApp && <StatusBadge status={latestApp.status} />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
                  <p className="text-muted-foreground">Loading...</p>
                </div>
              ) : draftApp ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-muted/50 border border-dashed">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Save className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Draft Application</span>
                      </div>
                      <StatusBadge status="DRAFT" />
                    </div>
                    <p className="text-xs text-muted-foreground mb-3">
                      Last saved: {formatDateTime(draftApp.updatedAt)}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="default"
                        className="flex-1"
                        onClick={() => navigate(`/customer/application/${draftApp.id}/edit`)}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Resume Draft
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleDiscardDraft(draftApp.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Discard
                      </Button>
                    </div>
                  </div>
                </div>
              ) : submittedApp ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Application ID</p>
                      <p className="font-medium">{submittedApp.id}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Submitted</p>
                      <p className="font-medium">{formatDateTime(submittedApp.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Status</p>
                      <StatusBadge status={submittedApp.status} />
                    </div>
                    <div>
                      <p className="text-muted-foreground">Appointment</p>
                      <p className="font-medium">
                        {submittedApp.appointmentDate 
                          ? formatDateTime(submittedApp.appointmentDate) 
                          : 'Not scheduled'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link to="/customer/status" className="flex-1">
                      <Button className="w-full">
                        Track Status
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      className="shrink-0"
                      disabled={!['REJECTED', 'REJECTED_BY_RE'].includes(submittedApp.status)}
                      onClick={() => navigate(`/customer/application/${submittedApp.id}/edit`)}
                      title={
                        ['REJECTED', 'REJECTED_BY_RE'].includes(submittedApp.status)
                          ? 'Edit and resubmit this application'
                          : 'Editing is available after rejection'
                      }
                    >
                      <Edit className="h-4 w-4" />
                      Edit
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground mb-4">No applications yet</p>
                  {canCreateNewApplication ? (
                    <Link to="/customer/application/new">
                      <Button>
                        <Plus className="h-4 w-4" />
                        Start CKYC Application
                      </Button>
                    </Link>
                  ) : (
                    <div className="p-4 rounded-lg bg-success/10 border border-success/20">
                      <p className="text-sm text-success-foreground font-medium">
                        {hasKinIssued
                          ? 'KIN has been issued. You cannot create new applications.'
                          : 'You have already started an application. Please edit/resubmit or track status.'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canCreateNewApplication ? (
                <Link 
                  to="/customer/application/new"
                  className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Plus className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">New Application</p>
                      <p className="text-sm text-muted-foreground">Start a new CKYC application</p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                </Link>
              ) : (
                <div className="flex items-center justify-between p-4 rounded-lg border border-muted bg-muted/30 opacity-60">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                      <CheckCircle className="h-5 w-5 text-success" />
                    </div>
                    <div>
                      <p className="font-medium">New Application</p>
                      <p className="text-sm text-muted-foreground">
                        {hasKinIssued
                          ? 'KIN issued - Cannot create new applications'
                          : 'Application already started - Please edit/resubmit or track status'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <Link 
                to="/customer/status"
                className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-info" />
                  </div>
                  <div>
                    <p className="font-medium">Track Status</p>
                    <p className="text-sm text-muted-foreground">View application timeline</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link 
                to="/customer/documents-guide"
                className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                    <CheckCircle className="h-5 w-5 text-success" />
                  </div>
                  <div>
                    <p className="font-medium">Documents Guide</p>
                    <p className="text-sm text-muted-foreground">View required documents checklist</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </PortalLayout>
  );
}
