
import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { io } from 'socket.io-client';

import HomePage from './pages/HomePage';
import ProviderDashboardSection from './components/ProviderDashboardSection';
import ProviderProfilePage from './pages/ProviderProfilePage';
import AuthPage from './pages/AuthPage';
import MessagesPage from './pages/MessagesPage';
import ProvidersPage from './pages/ProvidersPage';
import ProtectedRoute from './components/ProtectedRoute';
import api from './services/api';

import './App.css';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface DashboardCategory {
  id: string;
  name: string;
}

interface DashboardProvider {
  id: string;
  occupation: string;
  location: string;
  serviceDescription: string;
  averageRating?: number;
  totalReviews?: number;
  category?: {
    name: string;
  };
  user?: {
    name: string;
  };
}

interface DashboardMessage {
  id: string;
  sender?: {
    id: string;
  };
  isRead: boolean;
}

interface DashboardConversation {
  id: string;
}

interface ProviderApplication {
  id: string;
  occupation: string;
  serviceDescription: string;
  location: string;
  yearsOfExperience: number;
  approvalStatus: string;
  isSuspended?: boolean;
  suspensionReason?: string | null;
  profileImageUrl?: string | null;
  user?: {
    name?: string;
    email?: string;
    phoneNumber?: string;
  };
  category?: {
    name?: string;
  };
}

type ReportStatus =
  | 'pending'
  | 'under_review'
  | 'resolved'
  | 'dismissed';

interface ProviderReport {
  id: string;
  reason: string;
  description: string;
  status: ReportStatus;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt?: string;
  reporter?: {
    id?: string;
    name?: string;
    email?: string;
  };
  provider?: {
    id?: string;
    occupation?: string;
    location?: string;
    approvalStatus?: string;
    isSuspended?: boolean;
    suspensionReason?: string | null;
    user?: {
      name?: string;
      email?: string;
    };
  };
  reviewedBy?: {
    name?: string;
    email?: string;
  } | null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error
  ) {
    const response = (error as {
      response?: {
        data?: {
          message?: string | string[];
        };
      };
    }).response;

    const message = response?.data?.message;

    if (Array.isArray(message)) {
      return message.join(', ');
    }

    if (typeof message === 'string') {
      return message;
    }
  }

  return fallback;
}

function formatReportReason(reason: string): string {
  const reasons: Record<string, string> = {
    misleading_information: 'Misleading information',
    inappropriate_conduct: 'Inappropriate conduct',
    poor_service: 'Poor service',
    suspicious_activity: 'Suspicious activity',
    harassment: 'Harassment',
    other: 'Other',
  };

  return reasons[reason] ?? reason.replace(/_/g, ' ');
}

function formatReportStatus(status: string): string {
  const statuses: Record<string, string> = {
    pending: 'Pending',
    under_review: 'Under Review',
    resolved: 'Resolved',
    dismissed: 'Dismissed',
  };

  return statuses[status] ?? status;
}

function AdminDashboard() {
  const [applications, setApplications] = useState<ProviderApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [reports, setReports] = useState<ProviderReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState('');
  const [reportsSuccess, setReportsSuccess] = useState('');
  const [reportProcessingId, setReportProcessingId] = useState<string | null>(
    null,
  );

  const [statusDrafts, setStatusDrafts] = useState<
    Record<string, ReportStatus>
  >({});

  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});

  const [suspensionReasons, setSuspensionReasons] = useState<
    Record<string, string>
  >({});

  // Load pending provider applications.
  useEffect(() => {
    let isActive = true;

    async function fetchApplications() {
      try {
        const response = await api.get<ProviderApplication[]>(
          '/providers/admin/pending',
        );

        if (isActive) {
          setApplications(
            Array.isArray(response.data) ? response.data : [],
          );
          setError('');
        }
      } catch (err) {
        if (isActive) {
          setError(
            getErrorMessage(
              err,
              'Unable to load pending provider applications.',
            ),
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    void fetchApplications();

    return () => {
      isActive = false;
    };
  }, []);

  // Load reports submitted by residents.
  useEffect(() => {
    let isActive = true;

    async function fetchReports() {
      try {
        const response = await api.get<ProviderReport[]>('/reports/admin');

        if (isActive) {
          const loadedReports = Array.isArray(response.data)
            ? response.data
            : [];

          setReports(loadedReports);

          const initialStatuses: Record<string, ReportStatus> = {};
          const initialNotes: Record<string, string> = {};

          loadedReports.forEach((report) => {
            initialStatuses[report.id] = report.status;
            initialNotes[report.id] = report.adminNotes ?? '';
          });

          setStatusDrafts(initialStatuses);
          setNotesDrafts(initialNotes);
          setReportsError('');
        }
      } catch (err) {
        if (isActive) {
          setReportsError(
            getErrorMessage(err, 'Unable to load provider reports.'),
          );
        }
      } finally {
        if (isActive) {
          setReportsLoading(false);
        }
      }
    }

    void fetchReports();

    return () => {
      isActive = false;
    };
  }, []);

  async function loadApplications() {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.get<ProviderApplication[]>(
        '/providers/admin/pending',
      );

      setApplications(
        Array.isArray(response.data) ? response.data : [],
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Unable to refresh pending applications.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadReports() {
    setReportsLoading(true);
    setReportsError('');
    setReportsSuccess('');

    try {
      const response = await api.get<ProviderReport[]>('/reports/admin');

      const loadedReports = Array.isArray(response.data)
        ? response.data
        : [];

      setReports(loadedReports);

      const updatedStatuses: Record<string, ReportStatus> = {};
      const updatedNotes: Record<string, string> = {};

      loadedReports.forEach((report) => {
        updatedStatuses[report.id] = report.status;
        updatedNotes[report.id] = report.adminNotes ?? '';
      });

      setStatusDrafts(updatedStatuses);
      setNotesDrafts(updatedNotes);
    } catch (err) {
      setReportsError(
        getErrorMessage(err, 'Unable to refresh provider reports.'),
      );
    } finally {
      setReportsLoading(false);
    }
  }

  async function handleDecision(
    applicationId: string,
    decision: 'approve' | 'reject',
  ) {
    const action = decision === 'approve' ? 'approve' : 'reject';

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this provider application?`,
    );

    if (!confirmed) return;

    setProcessingId(applicationId);
    setError('');
    setSuccess('');

    try {
      await api.patch(
        `/providers/admin/${applicationId}/${decision}`,
      );

      setApplications((previous) =>
        previous.filter(
          (application) => application.id !== applicationId,
        ),
      );

      setSuccess(
        decision === 'approve'
          ? 'Provider application approved successfully.'
          : 'Provider application rejected successfully.',
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          `Unable to ${action} this application.`,
        ),
      );
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReportUpdate(reportId: string) {
    const status = statusDrafts[reportId];
    const adminNotes = notesDrafts[reportId] ?? '';

    if (!status) {
      setReportsError('Please select a report status.');
      return;
    }

    setReportProcessingId(reportId);
    setReportsError('');
    setReportsSuccess('');

    try {
      const response = await api.patch<ProviderReport>(
        `/reports/admin/${reportId}/status`,
        {
          status,
          adminNotes: adminNotes.trim(),
        },
      );

      setReports((previous) =>
        previous.map((report) =>
          report.id === reportId
            ? {
                ...report,
                ...response.data,
                status: response.data?.status ?? status,
                adminNotes:
                  response.data?.adminNotes ?? adminNotes.trim(),
              }
            : report,
        ),
      );

      setReportsSuccess('Report updated successfully.');
    } catch (err) {
      setReportsError(
        getErrorMessage(err, 'Unable to update this report.'),
      );
    } finally {
      setReportProcessingId(null);
    }
  }

  async function handleSuspendProvider(report: ProviderReport) {
    const providerId = report.provider?.id;

    if (!providerId) {
      setReportsError('Provider information is unavailable for this report.');
      return;
    }

    const reason = suspensionReasons[report.id]?.trim() ?? '';

    if (reason.length < 10) {
      setReportsError(
        'Please provide a suspension reason of at least 10 characters.',
      );
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to suspend this provider? They will no longer appear in the public directory.',
    );

    if (!confirmed) return;

    setReportProcessingId(report.id);
    setReportsError('');
    setReportsSuccess('');

    try {
      await api.patch(
        `/providers/admin/${providerId}/suspend`,
        { reason },
      );

      setReports((previous) =>
        previous.map((item) =>
          item.provider?.id === providerId
            ? {
                ...item,
                provider: {
                  ...item.provider,
                  isSuspended: true,
                  suspensionReason: reason,
                },
              }
            : item,
        ),
      );

      setReportsSuccess('Provider suspended successfully.');

      setSuspensionReasons((previous) => ({
        ...previous,
        [report.id]: '',
      }));
    } catch (err) {
      setReportsError(
        getErrorMessage(err, 'Unable to suspend this provider.'),
      );
    } finally {
      setReportProcessingId(null);
    }
  }

  async function handleReinstateProvider(report: ProviderReport) {
    const providerId = report.provider?.id;

    if (!providerId) {
      setReportsError('Provider information is unavailable for this report.');
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to reinstate this provider? They will become visible in the public directory again.',
    );

    if (!confirmed) return;

    setReportProcessingId(report.id);
    setReportsError('');
    setReportsSuccess('');

    try {
      await api.patch(
        `/providers/admin/${providerId}/reinstate`,
      );

      setReports((previous) =>
        previous.map((item) =>
          item.provider?.id === providerId
            ? {
                ...item,
                provider: {
                  ...item.provider,
                  isSuspended: false,
                  suspensionReason: null,
                },
              }
            : item,
        ),
      );

      setReportsSuccess('Provider reinstated successfully.');
    } catch (err) {
      setReportsError(
        getErrorMessage(err, 'Unable to reinstate this provider.'),
      );
    } finally {
      setReportProcessingId(null);
    }
  }

  return (
    <section className="admin-dashboard">
      <section className="admin-welcome">
        <div className="admin-welcome-copy">
          <span className="welcome-eyebrow">
            ADMINISTRATION WORKSPACE
          </span>

          <h1>Administrator Dashboard</h1>

          <p>
            Manage provider applications, review reports and help
            maintain the quality of Skillz Directory.
          </p>
        </div>

        <div className="admin-welcome-visual">
          <img
            src="/images/skillz-professional.jpg"
            alt="Black African professional at work"
          />
          <div className="admin-image-overlay" />
          <div className="admin-image-caption">
            <span>SKILLZ DIRECTORY ADMINISTRATION</span>
            <h2>Building a trusted professional community.</h2>
          </div>
        </div>
      </section>

      {/* PROVIDER APPLICATION MANAGEMENT */}
      <section
        className="admin-applications-section"
        id="pending-applications"
      >
        <div className="admin-section-heading">
          <div>
            <span className="section-eyebrow">
              PROVIDER MANAGEMENT
            </span>

            <h2>Pending provider applications</h2>

            <p>
              Review applications and decide which providers
              can appear in the public directory.
            </p>
          </div>

          <button
            className="admin-refresh-button"
            onClick={() => void loadApplications()}
            disabled={loading}
          >
            {loading ? 'Loading...' : '↻ Refresh'}
          </button>
        </div>

        {error && (
          <div className="admin-alert error">
            {error}
          </div>
        )}

        {success && (
          <div className="admin-alert success">
            {success}
          </div>
        )}

        {loading ? (
          <div className="admin-empty-state">
            <div className="loading-spinner" />
            <p>Loading provider applications...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="admin-empty-state">
            <span className="empty-icon">✓</span>
            <h3>No pending applications</h3>
            <p>
              There are currently no provider applications
              waiting for review.
            </p>
          </div>
        ) : (
          <div className="admin-applications-grid">
            {applications.map((application) => (
              <article
                className="admin-provider-card"
                key={application.id}
              >
                <div className="admin-provider-top">
                  <div className="admin-provider-avatar">
                    {application.profileImageUrl ? (
                      <img
                        src={
                          application.profileImageUrl.startsWith('http')
                            ? application.profileImageUrl
                            : `${api.defaults.baseURL?.replace(/\/api\/?$/, '') ?? ''}${application.profileImageUrl}`
                        }
                        alt={application.user?.name ?? 'Provider'}
                      />
                    ) : (
                      <span>
                        {(application.user?.name ?? 'P')
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="admin-provider-heading">
                    <h3>
                      {application.user?.name ?? 'Unnamed provider'}
                    </h3>

                    <p>
                      {application.user?.email ?? 'No email provided'}
                    </p>
                  </div>

                  <span className="admin-pending-badge">
                    Pending
                  </span>
                </div>

                <div className="admin-provider-details">
                  <div>
                    <span className="admin-detail-label">
                      Occupation
                    </span>
                    <strong>{application.occupation}</strong>
                  </div>

                  <div>
                    <span className="admin-detail-label">
                      Category
                    </span>
                    <strong>
                      {application.category?.name ?? 'Not specified'}
                    </strong>
                  </div>

                  <div>
                    <span className="admin-detail-label">
                      Location
                    </span>
                    <strong>{application.location}</strong>
                  </div>

                  <div>
                    <span className="admin-detail-label">
                      Experience
                    </span>
                    <strong>
                      {application.yearsOfExperience} years
                    </strong>
                  </div>

                  {application.user?.phoneNumber && (
                    <div>
                      <span className="admin-detail-label">
                        Phone number
                      </span>
                      <strong>{application.user.phoneNumber}</strong>
                    </div>
                  )}
                </div>

                <div className="admin-provider-description">
                  <span className="admin-detail-label">
                    Service description
                  </span>

                  <p>{application.serviceDescription}</p>
                </div>

                <div className="admin-provider-actions">
                  <button
                    className="admin-approve-button"
                    onClick={() =>
                      void handleDecision(application.id, 'approve')
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === application.id
                      ? 'Processing...'
                      : '✓ Approve'}
                  </button>

                  <button
                    className="admin-reject-button"
                    onClick={() =>
                      void handleDecision(application.id, 'reject')
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === application.id
                      ? 'Processing...'
                      : '✕ Reject'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* PROVIDER REPORT MANAGEMENT */}
      <section
        className="admin-reports-section"
        id="provider-reports"
      >
        <div className="admin-section-heading">
          <div>
            <span className="section-eyebrow">
              COMMUNITY SAFETY
            </span>

            <h2>Provider reports</h2>

            <p>
              Review reports submitted by residents and record
              the action taken for each report.
            </p>
          </div>

          <button
            className="admin-refresh-button"
            onClick={() => void loadReports()}
            disabled={reportsLoading}
          >
            {reportsLoading ? 'Loading...' : '↻ Refresh'}
          </button>
        </div>

        {reportsError && (
          <div className="admin-alert error">
            {reportsError}
          </div>
        )}

        {reportsSuccess && (
          <div className="admin-alert success">
            {reportsSuccess}
          </div>
        )}

        {reportsLoading ? (
          <div className="admin-empty-state">
            <div className="loading-spinner" />
            <p>Loading provider reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="admin-empty-state">
            <span className="empty-icon">✓</span>
            <h3>No provider reports</h3>
            <p>
              There are currently no reports waiting for administrator
              attention.
            </p>
          </div>
        ) : (
          <div className="admin-reports-list">
            {reports.map((report) => (
              <article className="admin-report-card" key={report.id}>
                <div className="admin-report-header">
                  <div>
                    <span className="admin-detail-label">
                      REPORTED PROVIDER
                    </span>

                    <h3>
                      {report.provider?.user?.name ??
                        report.provider?.occupation ??
                        'Unknown provider'}
                    </h3>

                    <p>
                      {report.provider?.user?.email ??
                        report.provider?.location ??
                        'Provider details unavailable'}
                    </p>
                  </div>

                  <span
                    className={`admin-report-status status-${report.status}`}
                  >
                    {formatReportStatus(report.status)}
                  </span>
                </div>

                <div className="admin-report-details">
                  <div>
                    <span className="admin-detail-label">
                      Submitted by
                    </span>
                    <strong>
                      {report.reporter?.name ?? 'Unknown resident'}
                    </strong>
                    <p>{report.reporter?.email ?? 'No email available'}</p>
                  </div>

                  <div>
                    <span className="admin-detail-label">
                      Reason
                    </span>
                    <strong>
                      {formatReportReason(report.reason)}
                    </strong>
                  </div>

                  <div>
                    <span className="admin-detail-label">
                      Date submitted
                    </span>
                    <strong>
                      {report.createdAt
                        ? new Date(report.createdAt).toLocaleString()
                        : 'Date unavailable'}
                    </strong>
                  </div>
                </div>

                <div className="admin-report-description">
                  <span className="admin-detail-label">
                    Resident's explanation
                  </span>
                  <p>{report.description}</p>
                </div>

                {/* PROVIDER SUSPENSION MANAGEMENT */}
                <div className="admin-provider-moderation">
                  <h4>Provider account moderation</h4>

                  {report.provider?.isSuspended ? (
                    <>
                      <span className="admin-suspension-status suspended">
                        Provider suspended
                      </span>

                      <p>
                        <strong>Suspension reason:</strong>{' '}
                        {report.provider.suspensionReason ??
                          'No reason recorded'}
                      </p>

                      <button
                        className="admin-reinstate-button"
                        onClick={() =>
                          void handleReinstateProvider(report)
                        }
                        disabled={reportProcessingId !== null}
                      >
                        {reportProcessingId === report.id
                          ? 'Processing...'
                          : 'Reinstate Provider'}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="admin-suspension-status active">
                        Provider active
                      </span>

                      {report.provider?.id ? (
                        <>
                          <label
                            htmlFor={`suspension-reason-${report.id}`}
                          >
                            Reason for suspension
                          </label>

                          <textarea
                            id={`suspension-reason-${report.id}`}
                            value={suspensionReasons[report.id] ?? ''}
                            onChange={(event) =>
                              setSuspensionReasons((previous) => ({
                                ...previous,
                                [report.id]: event.target.value,
                              }))
                            }
                            placeholder="Explain why this provider should be suspended..."
                            rows={3}
                            maxLength={500}
                          />

                          <button
                            className="admin-suspend-button"
                            onClick={() =>
                              void handleSuspendProvider(report)
                            }
                            disabled={reportProcessingId !== null}
                          >
                            {reportProcessingId === report.id
                              ? 'Processing...'
                              : 'Suspend Provider'}
                          </button>
                        </>
                      ) : (
                        <p>
                          Provider information is unavailable.
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="admin-report-management">
                  <h4>Administrator review</h4>

                  <label htmlFor={`report-status-${report.id}`}>
                    Report status
                  </label>

                  <select
                    id={`report-status-${report.id}`}
                    value={
                      statusDrafts[report.id] ?? report.status
                    }
                    onChange={(event) =>
                      setStatusDrafts((previous) => ({
                        ...previous,
                        [report.id]: event.target.value as ReportStatus,
                      }))
                    }
                  >
                    <option value="pending">Pending</option>
                    <option value="under_review">Under Review</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </select>

                  <label htmlFor={`report-notes-${report.id}`}>
                    Administrative notes
                  </label>

                  <textarea
                    id={`report-notes-${report.id}`}
                    value={notesDrafts[report.id] ?? ''}
                    onChange={(event) =>
                      setNotesDrafts((previous) => ({
                        ...previous,
                        [report.id]: event.target.value,
                      }))
                    }
                    placeholder="Record the findings or action taken..."
                    rows={3}
                    maxLength={2000}
                  />

                  {report.reviewedBy?.name && (
                    <p className="admin-reviewer-information">
                      Last reviewed by: {report.reviewedBy.name}
                    </p>
                  )}

                  <div className="admin-report-actions">
                    <button
                      className="admin-approve-button"
                      onClick={() =>
                        void handleReportUpdate(report.id)
                      }
                      disabled={reportProcessingId !== null}
                    >
                      {reportProcessingId === report.id
                        ? 'Saving...'
                        : 'Save review'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Resident dashboard data.
  const [categories, setCategories] = useState<DashboardCategory[]>([]);
  const [recommendedProviders, setRecommendedProviders] = useState<
    DashboardProvider[]
  >([]);
  const [residentContentLoading, setResidentContentLoading] = useState(true);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);

  // Load the logged-in user's profile.
  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const response = await api.get<User>('/users/me');

        if (isMounted) {
          setUser(response.data);
        }
      } catch {
        sessionStorage.removeItem('accessToken');
        sessionStorage.removeItem('user');
        navigate('/login', { replace: true });
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  // Load resident categories, providers and unread-message status.
  useEffect(() => {
    if (!user || user.role !== 'resident') {
      return;
    }

    let mounted = true;

    async function loadResidentContent() {
      setResidentContentLoading(true);

      try {
        const [
          categoriesResponse,
          providersResponse,
          conversationsResponse,
        ] = await Promise.all([
          api.get<DashboardCategory[]>('/categories'),
          api.get<DashboardProvider[]>('/providers/search'),
          api.get<DashboardConversation[]>('/conversations'),
        ]);

        if (!mounted) return;

        setCategories(
          Array.isArray(categoriesResponse.data)
            ? categoriesResponse.data.slice(0, 8)
            : [],
        );

        setRecommendedProviders(
          Array.isArray(providersResponse.data)
            ? providersResponse.data.slice(0, 4)
            : [],
        );

        const conversations = Array.isArray(conversationsResponse.data)
          ? conversationsResponse.data
          : [];

        const unreadResults = await Promise.all(
          conversations.map(async (conversation) => {
            try {
              const response = await api.get<DashboardMessage[]>(
                `/messages/conversation/${conversation.id}`,
              );

              return (
                Array.isArray(response.data) &&
                response.data.some(
                  (message) =>
                    message.sender?.id !== user?.id &&
                    message.isRead === false,
                )
              );
            } catch {
              return false;
            }
          }),
        );

        if (mounted) {
          setHasUnreadMessages(unreadResults.some(Boolean));
        }
      } catch (error) {
        console.error(
          'Unable to load resident dashboard content:',
          error,
        );
      } finally {
        if (mounted) {
          setResidentContentLoading(false);
        }
      }
    }

    void loadResidentContent();

    return () => {
      mounted = false;
    };
  }, [user]);

  // Listen for incoming messages while the resident dashboard is open.
  useEffect(() => {
    if (!user || user.role !== 'resident') {
      return;
    }

    const token = sessionStorage.getItem('accessToken');

    if (!token) return;

    const socket = io('http://localhost:3000/messages', {
      auth: { token },
    });

    socket.on('newMessage', (message: DashboardMessage) => {
      if (message.sender?.id && message.sender.id !== user.id) {
        setHasUnreadMessages(true);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  function handleLogout() {
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('user');
    navigate('/login', { replace: true });
  }

  if (loading) {
    return (
      <main className="dashboard-loading">
        <div className="loading-spinner" />
        <p>Preparing your Skillz Directory dashboard...</p>
      </main>
    );
  }

  if (!user) return null;

  const isProvider = user.role === 'service_provider';
  const isAdmin = user.role === 'admin';
  const isResident = user.role === 'resident';

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <main className="dashboard-page">
      <header className="dashboard-navbar">
        <button
          className="dashboard-brand"
          onClick={() => navigate('/dashboard')}
          aria-label="Go to dashboard"
        >
          <span className="brand-mark">S</span>
          <span>
            <strong>Skillz</strong>
            <small>DIRECTORY</small>
          </span>
        </button>

        <nav className="dashboard-nav">
          <button
            className="nav-link active"
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </button>

          {!isAdmin && (
            <button
              className="nav-link"
              onClick={() => navigate('/providers')}
            >
              {isProvider ? 'View Directory' : 'Find Providers'}
            </button>
          )}

          {isAdmin && (
            <>
              <button
                className="nav-link"
                onClick={() =>
                  document
                    .getElementById('pending-applications')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Pending Approvals
              </button>

              <button
                className="nav-link"
                onClick={() =>
                  document
                    .getElementById('provider-reports')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Provider Reports
              </button>
            </>
          )}

          <button
            className="nav-link messages-nav-link"
            onClick={() => navigate('/messages')}
          >
            Messages

            {isResident && hasUnreadMessages && (
              <span
                className="message-notification-dot"
                aria-label="You have unread messages"
                title="You have unread messages"
              />
            )}
          </button>
        </nav>

        <div className="dashboard-account">
          <div className="account-avatar">{initials}</div>

          <div className="account-details">
            <strong>{user.name}</strong>
            <span>{user.role.replace('_', ' ')}</span>
          </div>

          <button className="logout-button" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        {isAdmin && <AdminDashboard />}

        {/* RESIDENT DASHBOARD */}
        {isResident && (
          <>
            <section className="dashboard-welcome">
              <div className="welcome-copy">
                <span className="welcome-eyebrow">
                  YOUR SKILLZ DIRECTORY
                </span>

                <h1>Welcome back, {firstName}!</h1>

                <p>
                  Find trusted professionals, discover services and
                  connect with skilled people in your community.
                </p>

                {hasUnreadMessages && (
                  <button
                    className="resident-unread-notice"
                    onClick={() => navigate('/messages')}
                  >
                    <span className="message-notification-dot" />
                    You have received a new message. View your messages →
                  </button>
                )}

                <div className="welcome-actions">
                  <button
                    className="primary-action"
                    onClick={() => navigate('/providers')}
                  >
                    Explore service providers
                    <span>→</span>
                  </button>

                  <button
                    className="secondary-action"
                    onClick={() => navigate('/messages')}
                  >
                    Open messages
                  </button>
                </div>
              </div>

              <div className="welcome-visual">
                <img
                  src="/images/skillz-professional.jpg"
                  alt="Black African service professional at work"
                  className="welcome-image"
                />

                <div className="image-overlay" />

                <div className="image-caption">
                  <span>SKILLS. CONNECTIONS. OPPORTUNITIES.</span>
                  <h2>Find the right professional for the job.</h2>
                </div>

                <div className="floating-card floating-top">
                  <span>✓</span>
                  Trusted connections
                </div>

                <div className="floating-card floating-bottom">
                  <span>★</span>
                  Quality services
                </div>
              </div>
            </section>

            {/* CATEGORIES */}
            <section className="resident-discovery-section">
              <div className="resident-section-heading">
                <div>
                  <span className="section-eyebrow">
                    EXPLORE THE DIRECTORY
                  </span>

                  <h2>Some categories</h2>

                  <p>
                    Explore different services available in your community.
                  </p>
                </div>

                <button
                  className="resident-view-all"
                  onClick={() => navigate('/providers')}
                >
                  View all categories →
                </button>
              </div>

              {residentContentLoading ? (
                <p className="resident-loading">
                  Loading categories...
                </p>
              ) : categories.length === 0 ? (
                <p className="resident-empty">
                  No categories are available at the moment.
                </p>
              ) : (
                <div className="resident-category-list">
                  {categories.map((category) => (
                    <button
                      key={category.id}
                      className="resident-category-chip"
                      onClick={() =>
                        navigate(
                          `/providers?categoryId=${encodeURIComponent(category.id)}`,
                        )
                      }
                    >
                      <span className="resident-category-icon">✦</span>
                      {category.name}
                      <span className="resident-category-arrow">→</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* RECOMMENDED SERVICE PROVIDERS */}
            <section className="resident-providers-section">
              <div className="resident-section-heading">
                <div>
                  <span className="section-eyebrow">
                    DISCOVER PROFESSIONALS
                  </span>

                  <h2>Some service providers</h2>

                  <p>
                    Here are some professionals you can explore.
                  </p>
                </div>

                <button
                  className="resident-view-all"
                  onClick={() => navigate('/providers')}
                >
                  View all providers →
                </button>
              </div>

              {residentContentLoading ? (
                <p className="resident-loading">
                  Finding service providers...
                </p>
              ) : recommendedProviders.length === 0 ? (
                <p className="resident-empty">
                  No service providers are available right now.
                </p>
              ) : (
                <div className="resident-provider-list">
                  {recommendedProviders.map((provider) => (
                    <article
                      className="resident-provider-item"
                      key={provider.id}
                    >
                      <div className="resident-provider-avatar">
                        {(provider.user?.name ?? provider.occupation ?? 'P')
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div className="resident-provider-information">
                        <h3>
                          {provider.user?.name ?? provider.occupation}
                        </h3>

                        <span className="resident-provider-category">
                          {provider.category?.name ?? provider.occupation}
                        </span>

                        <p>{provider.serviceDescription}</p>

                        <div className="resident-provider-meta">
                          <span>⌖ {provider.location}</span>

                          {typeof provider.averageRating === 'number' && (
                            <span>
                              ★ {provider.averageRating.toFixed(1)}
                              {' '}({provider.totalReviews ?? 0} reviews)
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        className="resident-provider-view"
                        onClick={() =>
                          navigate(`/providers/${provider.id}`)
                        }
                      >
                        View profile →
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* SERVICE PROVIDER DASHBOARD */}
        {isProvider && (
          <>
            <section className="dashboard-welcome provider-welcome">
              <div className="welcome-copy">
                <span className="welcome-eyebrow">
                  PROFESSIONAL WORKSPACE
                </span>

                <h1>Welcome back, {firstName}!</h1>

                <p>
                  Manage your professional profile, showcase your skills
                  and connect with people looking for your services.
                </p>

                <div className="welcome-actions">
                  <button
                    className="primary-action"
                    onClick={() => navigate('/messages')}
                  >
                    View your messages
                    <span>→</span>
                  </button>

                  <button
                    className="secondary-action"
                    onClick={() => navigate('/providers')}
                  >
                    View directory
                  </button>
                </div>
              </div>

              <div className="welcome-visual">
                <img
                  src="/images/skillz-professional.jpg"
                  alt="Black African professional providing a service"
                  className="welcome-image"
                />

                <div className="image-overlay" />

                <div className="image-caption">
                  <span>SHOWCASE YOUR TALENT</span>
                  <h2>Let your skills create new opportunities.</h2>
                </div>
              </div>
            </section>

            <section className="dashboard-section provider-shortcuts">
              <div className="section-heading">
                <div>
                  <span className="section-eyebrow">
                    PROFESSIONAL TOOLS
                  </span>
                  <h2>Manage your business</h2>
                  <p>
                    Keep your profile up to date and stay connected.
                  </p>
                </div>
              </div>

              <div className="dashboard-cards">
                <div className="dashboard-card">
                  <span className="card-icon">◎</span>
                  <h3>Professional Profile</h3>
                  <p>
                    Update your occupation, service description,
                    location and professional photo below.
                  </p>
                  <span className="card-link">
                    Manage your profile ↓
                  </span>
                </div>

                <button
                  className="dashboard-card"
                  onClick={() => navigate('/messages')}
                >
                  <span className="card-icon">✉</span>
                  <span className="card-arrow">↗</span>
                  <h3>Messages</h3>
                  <p>
                    Communicate with residents and respond to
                    service enquiries.
                  </p>
                  <span className="card-link">Open messages →</span>
                </button>

                <button
                  className="dashboard-card"
                  onClick={() => navigate('/providers')}
                >
                  <span className="card-icon">⌕</span>
                  <span className="card-arrow">↗</span>
                  <h3>Service Directory</h3>
                  <p>
                    Explore the directory and see how services
                    are presented to visitors.
                  </p>
                  <span className="card-link">View directory →</span>
                </button>
              </div>
            </section>

            <ProviderDashboardSection />
          </>
        )}

        {/* ACCOUNT INFORMATION */}
        <section className="dashboard-bottom">
          <div className="bottom-information">
            <span className="section-eyebrow">ACCOUNT INFORMATION</span>
            <h2>Your profile</h2>

            <div className="profile-information">
              <div className="profile-avatar">{initials}</div>

              <div>
                <strong>{user.name}</strong>
                <p>{user.email}</p>
                <span className="role-label">
                  {user.role.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          <div className="bottom-tip">
            <span className="tip-icon">✦</span>
            <div>
              <h3>
                {isProvider
                  ? 'Grow your professional presence'
                  : isAdmin
                    ? 'Maintain a trusted directory'
                    : 'Make the most of Skillz Directory'}
              </h3>

              <p>
                {isProvider
                  ? 'Keep your professional information and skills updated so residents can learn about the services you offer.'
                  : isAdmin
                    ? 'Review provider applications and resident reports carefully to help maintain the quality of the directory.'
                    : 'Explore service providers, start conversations and build connections within your community.'}
              </p>
            </div>
          </div>
        </section>

        <footer className="dashboard-footer">
          <strong>Skillz Directory</strong>
          <span>Connecting skills with opportunities.</span>
        </footer>
      </div>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />

        <Route path="/login" element={<AuthPage />} />

        <Route path="/register" element={<AuthPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/messages"
          element={
            <ProtectedRoute>
              <MessagesPage />
            </ProtectedRoute>
          }
        />

        <Route path="/providers" element={<ProvidersPage />} />

        <Route
          path="/providers/:id"
          element={<ProviderProfilePage />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
