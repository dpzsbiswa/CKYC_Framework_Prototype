import { useState, useEffect, useCallback } from 'react';
import { ClipboardList, CheckSquare, Users, Clock, Send, Award, RefreshCw, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '@/layouts/PortalLayout';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { maskEmail } from '@/utils/masking';
import { reApi } from '@/api/endpoints';
import { formatDate } from '@/utils/masking';

const navItems = [
  { label: 'Dashboard', href: '/re/dashboard', icon: ClipboardList },
  { label: 'Check Activity Logs', href: '/re/activity-logs', icon: Clock },
];

interface REApplication {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  appointmentDate?: string;
  customerEmail: string;
  formData: any;
  documentCount?: number;
}

export default function REDashboard() {
  const [applications, setApplications] = useState<REApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchApplications = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await reApi.getApplications();
      setApplications(response.data || []);
    } catch (error) {
      console.error('Failed to fetch applications:', error);
      setApplications([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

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
  }, [fetchApplications]);

  // Calculate statistics dynamically
  const pendingCount = applications.filter(app => app.status === 'SUBMITTED').length;
  const verifiedCount = applications.filter(app => app.status === 'RE_VERIFIED').length;
  const forwardedCount = applications.filter(app => app.status === 'SENT_TO_REGISTRY').length;
  const approvedCount = applications.filter(app => app.status === 'KIN_ISSUED').length;
  
  const verifiedToday = applications.filter(app => {
    if (app.status !== 'RE_VERIFIED') return false;
    const today = new Date().toDateString();
    const verifiedDate = new Date(app.updatedAt).toDateString();
    return verifiedDate === today;
  }).length;
  
  const forwardedToday = applications.filter(app => {
    if (app.status !== 'SENT_TO_REGISTRY') return false;
    const today = new Date().toDateString();
    const forwardedDate = new Date(app.updatedAt).toDateString();
    return forwardedDate === today;
  }).length;

  return (
    <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Reporting Entity Dashboard</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchApplications}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Pending Verifications" value={pendingCount} icon={ClipboardList} variant="warning" />
          <StatCard title="Verified" value={verifiedCount} icon={CheckSquare} variant="primary" />
          <StatCard title="Forwarded to Registry" value={forwardedCount} icon={Send} variant="primary" />
          <StatCard title="Approved (KIN Issued)" value={approvedCount} icon={Award} variant="success" />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Total Applications" value={applications.length} icon={Users} variant="primary" />
          <StatCard title="Verified Today" value={verifiedToday} icon={CheckSquare} variant="success" />
          <StatCard title="Forwarded Today" value={forwardedToday} icon={Send} variant="primary" />
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Assigned Applications</CardTitle>
              <span className="text-sm text-muted-foreground">
                Auto-refreshes every 30 seconds
              </span>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <Clock className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2 animate-spin" />
                <p className="text-muted-foreground">Loading applications...</p>
              </div>
            ) : applications.length === 0 ? (
              <div className="text-center py-8">
                <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">No applications assigned yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Application ID</th>
                      <th>Customer Name</th>
                      <th>Email</th>
                      <th>Submitted</th>
                      <th>Appointment</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map(app => (
                      <tr key={app.id}>
                        <td className="font-medium">{app.id}</td>
                        <td>{app.formData?.fullName || 'N/A'}</td>
                        <td>{maskEmail(app.customerEmail)}</td>
                        <td>{formatDate(app.createdAt)}</td>
                        <td>{app.appointmentDate ? formatDate(app.appointmentDate) : 'N/A'}</td>
                        <td><StatusBadge status={app.status as any} /></td>
                        <td>
                          {app.status === 'KIN_ISSUED' ? (
                            <Link to={`/re/applications/${app.id}/verify`}>
                              <Button 
                                size="sm" 
                                variant="outline"
                              >
                                View Details
                              </Button>
                            </Link>
                          ) : (
                            <Link to={`/re/applications/${app.id}/verify`}>
                              <Button 
                                size="sm" 
                                variant={
                                  app.status === 'SUBMITTED' 
                                    ? 'default' 
                                    : app.status === 'RE_VERIFIED' 
                                    ? 'default'
                                    : 'outline'
                                }
                              >
                                {app.status === 'SUBMITTED' 
                                  ? 'Verify' 
                                  : app.status === 'RE_VERIFIED'
                                  ? 'Forward'
                                  : app.status === 'SENT_TO_REGISTRY'
                                  ? 'At Registry'
                                  : 'View'}
                              </Button>
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
