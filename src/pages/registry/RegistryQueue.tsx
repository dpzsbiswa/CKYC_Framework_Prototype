import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, BarChart3, CheckCircle, XCircle, Clock, RefreshCw, Award, Building2, Landmark, Users } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { registryApi } from '@/api/endpoints';
import { formatDate, maskEmail } from '@/utils/masking';

interface RegistryApplication {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  appointmentDate?: string;
  customerEmail: string;
  reportingEntityEmail: string;
  formData: any;
  documentCount?: number;
}

export default function RegistryQueue() {
  const [applications, setApplications] = useState<RegistryApplication[]>([]);
  const [allApplications, setAllApplications] = useState<RegistryApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'all'>('pending');
  const [userCounts, setUserCounts] = useState({ reportingEntities: 0, bfi: 0 });
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    approvedToday: 0,
    rejected: 0,
    totalKins: 0,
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

  const fetchApplications = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await registryApi.getAllApplications();
      const allApps = response.data || [];
      setAllApplications(allApps);
      
      // Filter based on active tab
      if (activeTab === 'pending') {
        setApplications(allApps.filter(app => app.status === 'SENT_TO_REGISTRY'));
      } else if (activeTab === 'approved') {
        setApplications(allApps.filter(app => app.status === 'KIN_ISSUED'));
      } else {
        setApplications(allApps);
      }

      // Update stats from fetched applications
      updateStatsFromApplications(allApps);
    } catch (error) {
      console.error('Failed to fetch applications:', error);
      setApplications([]);
      setAllApplications([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  const updateStatsFromApplications = (apps: RegistryApplication[]) => {
    setStats({
      pending: apps.filter(app => app.status === 'SENT_TO_REGISTRY').length,
      approved: apps.filter(app => app.status === 'KIN_ISSUED').length,
      approvedToday: apps.filter(app => {
        if (app.status !== 'KIN_ISSUED') return false;
        const today = new Date().toDateString();
        const approvedDate = new Date(app.updatedAt).toDateString();
        return approvedDate === today;
      }).length,
      rejected: apps.filter(app => app.status === 'REJECTED').length,
      totalKins: apps.filter(app => app.status === 'KIN_ISSUED').length,
    });
  };

  const fetchStats = useCallback(async () => {
    try {
      const response = await registryApi.getReportSummary();
      if (response.data) {
        setStats(prev => ({
          ...prev,
          pending: response.data.pendingApplications || prev.pending,
          approvedToday: response.data.approvedToday || prev.approvedToday,
          rejected: response.data.rejectedApplications || prev.rejected,
          totalKins: response.data.totalKins || prev.totalKins,
        }));
      }
      // Also update from allApplications if available
      if (allApplications.length > 0) {
        updateStatsFromApplications(allApplications);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
      // Calculate from fetched applications as fallback
      if (allApplications.length > 0) {
        updateStatsFromApplications(allApplications);
      }
    }
  }, [allApplications]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    if (allApplications.length > 0) {
      updateStatsFromApplications(allApplications);
    }
  }, [allApplications]);

  const fetchUserCounts = useCallback(async () => {
    try {
      const response = await registryApi.getUserCounts();
      if (response.data) {
        setUserCounts(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch user counts:', error);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
    fetchUserCounts();
    
    // Auto-refresh every 60 seconds (increased from 30 to reduce rate limit issues)
    // Only refresh when tab is visible
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchApplications();
        fetchUserCounts();
      }
    };
    
    const interval = setInterval(() => {
      // Only refresh if tab is visible
      if (document.visibilityState === 'visible') {
        fetchApplications();
        fetchUserCounts();
      }
    }, 60000); // 60 seconds instead of 30

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchApplications, fetchUserCounts]);

  return (
    <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Registry Dashboard</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchApplications();
              fetchStats();
            }}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <StatCard title="Pending" value={stats.pending} icon={ClipboardList} variant="warning" />
          <StatCard title="Approved" value={stats.approved} icon={Award} variant="success" />
          <StatCard title="Approved Today" value={stats.approvedToday} icon={CheckCircle} variant="success" />
          <StatCard title="Rejected" value={stats.rejected} icon={XCircle} variant="destructive" />
          <StatCard title="Total KINs" value={stats.totalKins} icon={BarChart3} variant="primary" />
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Applications</CardTitle>
              <span className="text-sm text-muted-foreground">
                Auto-refreshes every 30 seconds
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'pending' | 'approved' | 'all')}>
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
                <TabsTrigger value="approved">Approved ({stats.approved})</TabsTrigger>
                <TabsTrigger value="all">All ({allApplications.length})</TabsTrigger>
              </TabsList>
              <TabsContent value={activeTab} className="mt-0">
            {isLoading ? (
              <div className="text-center py-8">
                <Clock className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2 animate-spin" />
                <p className="text-muted-foreground">Loading applications...</p>
              </div>
            ) : applications.length === 0 ? (
              <div className="text-center py-8">
                <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  {activeTab === 'pending' 
                    ? 'No pending applications' 
                    : activeTab === 'approved'
                    ? 'No approved applications'
                    : 'No applications'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Application ID</th>
                      <th>Customer Name</th>
                      <th>Email</th>
                      <th>Reporting Entity</th>
                      <th>Status</th>
                      <th>Submitted</th>
                      <th>Appointment</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map(app => (
                      <tr key={app.id}>
                        <td className="font-medium">{app.id}</td>
                        <td>{app.formData?.fullName || 'N/A'}</td>
                        <td>{maskEmail(app.customerEmail)}</td>
                        <td>{app.reportingEntityEmail}</td>
                        <td><StatusBadge status={app.status as any} /></td>
                        <td>{formatDate(app.createdAt)}</td>
                        <td>{app.appointmentDate ? formatDate(app.appointmentDate) : 'N/A'}</td>
                        <td>
                          <Link to={`/registry/applications/${app.id}`}>
                            <Button size="sm" variant="default">
                              {app.status === 'KIN_ISSUED' ? 'View Details' : 'View'}
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
