import { useState, useEffect, useCallback } from 'react';
import { 
  BarChart3, 
  RefreshCw, 
  ClipboardList, 
  Award, 
  XCircle, 
  Users, 
  Building2, 
  Landmark,
  Shield,
  TrendingUp,
  Clock,
  CheckCircle,
  FileText,
  Brain,
  Eye,
  Zap,
  AlertTriangle,
  Mail
} from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { StatCard } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { registryApi } from '@/api/endpoints';
import { ReportSummary, AIStatistics } from '@/types';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';

const COLORS = {
  primary: '#3b82f6',
  success: '#22c55e',
  warning: '#f59e0b',
  destructive: '#ef4444',
  info: '#06b6d4',
};

const PIE_COLORS = [COLORS.primary, COLORS.success, COLORS.warning, COLORS.destructive, '#8b5cf6', '#ec4899'];

export default function RegistryReports() {
  const [reportData, setReportData] = useState<ReportSummary | null>(null);
  const [aiStats, setAiStats] = useState<AIStatistics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAI, setIsLoadingAI] = useState(true);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [userCounts, setUserCounts] = useState({ reportingEntities: 0, bfi: 0 });

  // Dynamic nav items with counts
  const navItems = [
    { label: 'CKYC Registry', href: '/registry/dashboard', icon: ClipboardList },
    { label: `Reporting Entities (${userCounts.reportingEntities})`, href: '/registry/reporting-entities', icon: Building2 },
    { label: `Bank and Financial Institutions (${userCounts.bfi})`, href: '/registry/bfi', icon: Landmark },
    { label: 'Account Management', href: '/registry/accounts', icon: Users },
    { label: 'CKYC Overall Report', href: '/registry/reports', icon: BarChart3 },
    { label: 'Activity Logs', href: '/registry/activity-logs', icon: Clock },
  ];

  const fetchReportData = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await registryApi.getReportSummary();
      if (response.data) {
        setReportData(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch report data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchAIStats = useCallback(async () => {
    try {
      setIsLoadingAI(true);
      const response = await registryApi.getAIStatistics();
      if (response.data) {
        setAiStats(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch AI statistics:', error);
    } finally {
      setIsLoadingAI(false);
    }
  }, []);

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

  const handleSendEmail = useCallback(async () => {
    try {
      setIsSendingEmail(true);
      setEmailSent(false);
      const response = await registryApi.sendReportEmail();
      if (response.data) {
        setEmailSent(true);
        // Clear success message after 5 seconds
        setTimeout(() => setEmailSent(false), 5000);
      }
    } catch (error) {
      console.error('Failed to send report email:', error);
      alert('Failed to send report email. Please try again.');
    } finally {
      setIsSendingEmail(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
    fetchAIStats();
    fetchUserCounts();
    
    // Auto-refresh every 60 seconds (increased from 30 to reduce rate limit issues)
    // Only refresh when tab is visible
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchReportData();
        fetchAIStats();
        fetchUserCounts();
      }
    };
    
    const interval = setInterval(() => {
      // Only refresh if tab is visible
      if (document.visibilityState === 'visible') {
        fetchReportData();
        fetchAIStats();
        fetchUserCounts();
      }
    }, 60000); // 60 seconds instead of 30

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchReportData, fetchAIStats, fetchUserCounts]);

  if (isLoading && !reportData) {
    return (
      <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <RefreshCw className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2 animate-spin" />
            <p className="text-muted-foreground">Loading report data...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  if (!reportData) {
    return (
      <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <BarChart3 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">Failed to load report data</p>
            <Button onClick={fetchReportData} className="mt-4">Retry</Button>
          </div>
        </div>
      </PortalLayout>
    );
  }

  const { totals, statusBreakdown, pendingAging, topReportingEntities, dailyTrends, weeklyTrends, approvalRate, todayStats, last7DaysStats } = reportData;

  // Prepare data for status breakdown pie chart
  const statusData = Object.entries(statusBreakdown).map(([status, count]) => ({
    name: status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value: count,
  }));

  // Prepare data for pending aging bar chart
  const agingData = Object.entries(pendingAging).map(([range, count]) => ({
    range,
    count,
  }));

  // Prepare data for top reporting entities
  const topREData = topReportingEntities.slice(0, 5).map(re => ({
    name: re.reportingEntityName.length > 20 
      ? re.reportingEntityName.substring(0, 20) + '...' 
      : re.reportingEntityName,
    applications: re.applicationCount,
  }));

  return (
    <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">CKYC Overall Report</h1>
            <p className="text-muted-foreground mt-1">
              Comprehensive overview of all CKYC entities and statistics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSendEmail}
              disabled={isSendingEmail || isLoading || isLoadingAI}
              className="gap-2"
            >
              <Mail className={`h-4 w-4 ${isSendingEmail ? 'animate-pulse' : ''}`} />
              {isSendingEmail ? 'Sending...' : emailSent ? 'Email Sent!' : 'Send Email Report'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchReportData();
                fetchAIStats();
                fetchUserCounts();
              }}
              disabled={isLoading || isLoadingAI}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading || isLoadingAI ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Key Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Applications" 
            value={totals.applications} 
            icon={FileText} 
            variant="primary"
            subtitle={`${todayStats.applications} today`}
          />
          <StatCard 
            title="KINs Issued" 
            value={totals.kinIssued} 
            icon={Award} 
            variant="success"
            subtitle={`${todayStats.approved} today`}
          />
          <StatCard 
            title="Pending Review" 
            value={totals.pending} 
            icon={Clock} 
            variant="warning"
            subtitle={`${todayStats.pending} today`}
          />
          <StatCard 
            title="Approval Rate" 
            value={`${approvalRate}%`} 
            icon={TrendingUp} 
            variant="primary"
            subtitle={`${last7DaysStats.approved} approved in last 7 days`}
          />
        </div>

        {/* Entity Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard 
            title="Total Customers" 
            value={totals.customers} 
            icon={Users} 
            variant="default"
          />
          <StatCard 
            title="Reporting Entities" 
            value={totals.reportingEntities} 
            icon={Building2} 
            variant="primary"
          />
          <StatCard 
            title="BFI Institutions" 
            value={totals.bfi} 
            icon={Landmark} 
            variant="default"
          />
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Daily Trends */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Applications Trend (Last 30 Days)</CardTitle>
              <CardDescription>New applications and approvals over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dailyTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 11 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    interval={0}
                    minTickGap={-5}
                  />
                  <YAxis />
                  <Tooltip 
                    labelFormatter={(value) => `Date: ${value}`}
                    formatter={(value: number) => [value, '']}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="applications" 
                    stroke={COLORS.primary} 
                    name="Applications"
                    strokeWidth={2}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="approved" 
                    stroke={COLORS.success} 
                    name="Approved"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Status Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Application Status Breakdown</CardTitle>
              <CardDescription>Distribution of applications by status</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pending Aging */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Applications Aging</CardTitle>
              <CardDescription>Distribution of pending applications by age</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={agingData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="count" fill={COLORS.warning} name="Pending Count" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Top Reporting Entities */}
          <Card>
            <CardHeader>
              <CardTitle>Top Reporting Entities</CardTitle>
              <CardDescription>Entities with most applications</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={topREData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={120} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="applications" fill={COLORS.primary} name="Applications" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Weekly Trends */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Trends (Last 12 Weeks)</CardTitle>
            <CardDescription>Application and approval trends by week</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={weeklyTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="week" 
                  tick={{ fontSize: 12 }}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(value, payload) => {
                    if (payload && payload[0] && payload[0].payload) {
                      return `Week: ${value} (Starting ${payload[0].payload.startDate})`;
                    }
                    return value;
                  }}
                />
                <Legend />
                <Bar dataKey="applications" fill={COLORS.primary} name="Applications" />
                <Bar dataKey="approved" fill={COLORS.success} name="Approved" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Summary Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Rejected" 
            value={totals.rejected} 
            icon={XCircle} 
            variant="destructive"
          />
          <StatCard 
            title="BFI Lookups" 
            value={totals.bfiLookups} 
            icon={Shield} 
            variant="default"
          />
          <StatCard 
            title="This Week" 
            value={last7DaysStats.applications} 
            icon={TrendingUp} 
            variant="primary"
            subtitle={`${last7DaysStats.approved} approved`}
          />
          <StatCard 
            title="Today" 
            value={todayStats.applications} 
            icon={CheckCircle} 
            variant="success"
            subtitle={`${todayStats.approved} approved`}
          />
        </div>

        {/* AI & OCR Processing Reports Section */}
        {aiStats && (
          <div className="space-y-6 border-t pt-6">
            <div className="flex items-center gap-3">
              <Brain className="h-6 w-6 text-purple-600" />
              <div className="flex-1">
                <h2 className="text-2xl font-bold">AI & OCR Processing Reports</h2>
                <p className="text-muted-foreground">Comprehensive analytics on document processing and OCR accuracy</p>
                {aiStats.overview.totalDocuments === 0 && (
                  <div className="mt-2 p-3 rounded-lg bg-info/10 border border-info/20">
                    <p className="text-sm text-black flex items-center gap-2">
                      <Eye className="h-4 w-4" />
                      <span>No OCR processing events found yet. OCR events are automatically tracked when documents are validated during form filling or uploaded to the system.</span>
                    </p>
                  </div>
                )}
                {aiStats.overview.totalDocuments > 0 && aiStats.overview.totalProcessed === 0 && (
                  <div className="mt-2 p-3 rounded-lg bg-warning/10 border border-warning/20">
                    <p className="text-sm text-warning-foreground flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      <span>{aiStats.overview.totalDocuments} OCR operations found but none have confidence data. This may indicate OCR processing failed during validation or upload.</span>
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* AI Overview Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard 
                title="Total OCR Operations" 
                value={aiStats.overview.totalDocuments} 
                icon={Brain} 
                variant="primary"
                subtitle={`${aiStats.overview.validationCount || 0} validations, ${aiStats.overview.uploadCount || 0} uploads`}
              />
              <StatCard 
                title="Processed with OCR" 
                value={aiStats.overview.totalProcessed} 
                icon={FileText} 
                variant="primary"
                subtitle={`${aiStats.overview.processingRate}% processing rate`}
              />
              <StatCard 
                title="Average OCR Confidence" 
                value={`${aiStats.overview.avgConfidence}%`} 
                icon={Eye} 
                variant={aiStats.overview.avgConfidence >= 85 ? 'success' : aiStats.overview.avgConfidence >= 70 ? 'warning' : 'destructive'}
                subtitle={`${aiStats.overview.highConfidenceRate}% high confidence (≥85%)`}
              />
              <StatCard 
                title="Extraction Success Rate" 
                value={`${aiStats.overview.extractionSuccessRate}%`} 
                icon={Zap} 
                variant={aiStats.overview.extractionSuccessRate >= 90 ? 'success' : 'warning'}
                subtitle={`${aiStats.overview.extractionSuccessCount} successful extractions`}
              />
            </div>

            {/* Additional AI Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <StatCard 
                title="Low Confidence Events" 
                value={aiStats.overview.lowConfidenceCount} 
                icon={AlertTriangle} 
                variant={aiStats.overview.lowConfidenceCount > 0 ? 'destructive' : 'success'}
                subtitle={`${aiStats.overview.lowConfidenceRate}% need attention (<70%)`}
              />
              <StatCard 
                title="Validation OCR Events" 
                value={aiStats.overview.validationCount || 0} 
                icon={CheckCircle} 
                variant="info"
                subtitle="Form validation OCR processing"
              />
              <StatCard 
                title="Upload OCR Events" 
                value={aiStats.overview.uploadCount || 0} 
                icon={FileText} 
                variant="default"
                subtitle="Document upload OCR processing"
              />
            </div>

            {/* Document Type Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Document Type Performance</CardTitle>
                  <CardDescription>OCR statistics by document type</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold">NID Documents</span>
                        <Badge variant={aiStats.documentTypeBreakdown.NID.avgConfidence >= 85 ? 'success' : 'warning'}>
                          {aiStats.documentTypeBreakdown.NID.avgConfidence.toFixed(1)}% avg
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Total: </span>
                          <span className="font-medium">{aiStats.documentTypeBreakdown.NID.total}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Processed: </span>
                          <span className="font-medium">{aiStats.documentTypeBreakdown.NID.processed}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold">Secondary Documents</span>
                        <Badge variant={aiStats.documentTypeBreakdown.SECONDARY.avgConfidence >= 85 ? 'success' : 'warning'}>
                          {aiStats.documentTypeBreakdown.SECONDARY.avgConfidence.toFixed(1)}% avg
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Total: </span>
                          <span className="font-medium">{aiStats.documentTypeBreakdown.SECONDARY.total}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Processed: </span>
                          <span className="font-medium">{aiStats.documentTypeBreakdown.SECONDARY.processed}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Confidence Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle>OCR Confidence Distribution</CardTitle>
                  <CardDescription>Distribution of documents by confidence level</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={Object.entries(aiStats.confidenceDistribution).map(([range, count]) => ({
                      range,
                      count,
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="range" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar 
                        dataKey="count" 
                        fill={COLORS.primary} 
                        name="Document Count"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* OCR Trends Over Time */}
            <Card>
              <CardHeader>
                <CardTitle>OCR Processing Trends (Last 30 Days)</CardTitle>
                <CardDescription>Daily document processing and average confidence trends</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <AreaChart data={aiStats.dailyTrends}>
                    <defs>
                      <linearGradient id="colorConfidence" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={COLORS.info} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={COLORS.info} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 11 }}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                      interval={0}
                      minTickGap={-5}
                    />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} />
                    <Tooltip 
                      labelFormatter={(value) => `Date: ${value}`}
                      formatter={(value: any, name: string) => {
                        if (name === 'avgConfidence') return [`${value}%`, 'Avg Confidence'];
                        return [value, name === 'processed' ? 'Processed' : 'Total'];
                      }}
                    />
                    <Legend />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="processed"
                      stroke={COLORS.success}
                      fillOpacity={0.6}
                      fill={COLORS.success}
                      name="Processed"
                    />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="total"
                      stroke={COLORS.primary}
                      fillOpacity={0.4}
                      fill={COLORS.primary}
                      name="Total Documents"
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avgConfidence"
                      stroke={COLORS.info}
                      strokeWidth={3}
                      name="Avg Confidence %"
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* OCR Event Type Breakdown */}
            {aiStats.overview.validationCount !== undefined && (
              <Card>
                <CardHeader>
                  <CardTitle>OCR Processing by Type</CardTitle>
                  <CardDescription>Breakdown of validation vs upload OCR events</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Validation OCR', value: aiStats.overview.validationCount || 0 },
                          { name: 'Upload OCR', value: aiStats.overview.uploadCount || 0 },
                        ]}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        <Cell fill={COLORS.info} />
                        <Cell fill={COLORS.primary} />
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Recent Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Performance (Last 7 Days)</CardTitle>
                <CardDescription>Short-term OCR processing metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-sm text-muted-foreground mb-1">OCR Operations Processed</p>
                    <p className="text-2xl font-bold">{aiStats.recentStats.processed}</p>
                    <p className="text-xs text-muted-foreground mt-1">out of {aiStats.recentStats.total} total</p>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-sm text-muted-foreground mb-1">Average Confidence</p>
                    <p className={`text-2xl font-bold ${aiStats.recentStats.avgConfidence >= 85 ? 'text-success' : aiStats.recentStats.avgConfidence >= 70 ? 'text-warning' : 'text-destructive'}`}>
                      {aiStats.recentStats.avgConfidence.toFixed(1)}%
                    </p>
                    <Badge 
                      variant={aiStats.recentStats.avgConfidence >= 85 ? 'success' : aiStats.recentStats.avgConfidence >= 70 ? 'warning' : 'destructive'}
                      className="mt-1"
                    >
                      {aiStats.recentStats.avgConfidence >= 85 ? 'Excellent' : aiStats.recentStats.avgConfidence >= 70 ? 'Good' : 'Needs Attention'}
                    </Badge>
                  </div>
                  <div className="p-4 border rounded-lg text-center">
                    <p className="text-sm text-muted-foreground mb-1">Processing Rate</p>
                    <p className="text-2xl font-bold">
                      {aiStats.recentStats.total > 0 
                        ? ((aiStats.recentStats.processed / aiStats.recentStats.total) * 100).toFixed(1)
                        : 0}%
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">operations processed</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {isLoadingAI && !aiStats && (
          <div className="border-t pt-6">
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <RefreshCw className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2 animate-spin" />
                <p className="text-muted-foreground">Loading AI statistics...</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
