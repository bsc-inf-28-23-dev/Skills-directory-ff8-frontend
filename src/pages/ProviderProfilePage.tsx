
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';

import api from '../services/api';
import './ProviderProfilePage.css';

interface Provider {
  id: string;
  user: {
    id: string;
    name: string;
  };
  category: {
    id: string;
    name: string;
  } | null;
  skills: {
    id: string;
    name: string;
  }[];
  occupation: string;
  serviceDescription: string;
  yearsOfExperience: number;
  location: string;
  phoneNumber: string | null;
  profileImageUrl?: string | null;
  averageRating: number;
  totalReviews: number;
}

interface Review {
  id: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  resident?: {
    id?: string;
    name?: string;
  };
  user?: {
    id?: string;
    name?: string;
  };
}

interface ReviewsResponse {
  providerId: string;
  averageRating: number;
  totalReviews: number;
  reviews: Review[];
}

interface StoredUser {
  id?: string;
  role?: string;
}

function getStoredUser(): StoredUser | null {
  try {
    const storedUser = sessionStorage.getItem('user');
    return storedUser ? (JSON.parse(storedUser) as StoredUser) : null;
  } catch {
    return null;
  }
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
  }

  return fallback;
}

function getProfileImageUrl(imagePath?: string | null): string {
  if (!imagePath) return '';

  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }

  const backendOrigin = new URL(
    api.defaults.baseURL || 'http://localhost:3000/api',
    window.location.origin,
  ).origin;

  return `${backendOrigin}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

function ProviderProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contacting, setContacting] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  // Review state
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [editingReview, setEditingReview] = useState(false);

  // Report state
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [reportError, setReportError] = useState('');

  // Provider blocking state
  const [isBlocked, setIsBlocked] = useState(false);
  const [checkingBlockStatus, setCheckingBlockStatus] = useState(false);
  const [updatingBlock, setUpdatingBlock] = useState(false);
  const [blockMessage, setBlockMessage] = useState('');
  const [blockError, setBlockError] = useState('');

  const accessToken = sessionStorage.getItem('accessToken');
  const currentUser = getStoredUser();

  const isResident =
    Boolean(accessToken) && currentUser?.role?.toLowerCase() === 'resident';

  const ownReview = reviews.find(
    (review) =>
      currentUser?.id &&
      (review.resident?.id === currentUser.id ||
        review.user?.id === currentUser.id),
  );

  async function refreshProfile() {
    if (!id) return;

    const [profileResponse, reviewsResponse] = await Promise.all([
      api.get<Provider>(`/providers/${id}`),
      api.get<ReviewsResponse>(`/reviews/provider/${id}`),
    ]);

    setProvider({
      ...profileResponse.data,
      averageRating: reviewsResponse.data.averageRating,
      totalReviews: reviewsResponse.data.totalReviews,
    });

    setReviews(reviewsResponse.data.reviews ?? []);
    setPhotoFailed(false);
  }

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      if (!id) {
        setError('Provider ID is missing.');
        setLoading(false);
        return;
      }

      setError('');

      try {
        const [profileResponse, reviewsResponse] = await Promise.all([
          api.get<Provider>(`/providers/${id}`),
          api.get<ReviewsResponse>(`/reviews/provider/${id}`),
        ]);

        if (mounted) {
          setProvider({
            ...profileResponse.data,
            averageRating: reviewsResponse.data.averageRating,
            totalReviews: reviewsResponse.data.totalReviews,
          });

          setReviews(reviewsResponse.data.reviews ?? []);
          setPhotoFailed(false);
        }
      } catch (error: unknown) {
        if (mounted) {
          setError(
            getErrorMessage(
              error,
              'Could not load this provider profile. Please try again.',
            ),
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, [id]);

  // Check whether this resident has blocked the provider.
 useEffect(() => {
  if (!id || !isResident) {
    return;
  }

  let mounted = true;

    async function checkBlockStatus() {
      setCheckingBlockStatus(true);
      setBlockError('');

      try {
        const response = await api.get<boolean>(`/blocks/${id}/status`);

        if (mounted) {
          setIsBlocked(
            typeof response.data === 'boolean'
              ? response.data
              : Boolean(
                  (response.data as unknown as { isBlocked?: boolean })
                    ?.isBlocked,
                ),
          );
        }
      } catch (error: unknown) {
        if (mounted) {
          setBlockError(
            getErrorMessage(
              error,
              'Could not check this provider’s block status.',
            ),
          );
        }
      } finally {
        if (mounted) {
          setCheckingBlockStatus(false);
        }
      }
    }

    void checkBlockStatus();

    return () => {
      mounted = false;
    };
  }, [id, isResident]);

  async function toggleProviderBlock() {
    if (!provider || !isResident) return;

    const action = isBlocked ? 'unblock' : 'block';

    if (
      action === 'block' &&
      !window.confirm(
        `Are you sure you want to block ${provider.user?.name || 'this provider'}? You will no longer be able to start conversations or send messages to this provider.`,
      )
    ) {
      return;
    }

    setUpdatingBlock(true);
    setBlockError('');
    setBlockMessage('');

    try {
      if (isBlocked) {
        await api.delete(`/blocks/${provider.id}`);
        setIsBlocked(false);
        setBlockMessage('Provider unblocked successfully.');
      } else {
        await api.post(`/blocks/${provider.id}`);
        setIsBlocked(true);
        setBlockMessage(
          'Provider blocked successfully. You can unblock this provider at any time.',
        );
      }
    } catch (error: unknown) {
      setBlockError(
        getErrorMessage(
          error,
          `Could not ${action} this provider. Please try again.`,
        ),
      );
    } finally {
      setUpdatingBlock(false);
    }
  }

  async function contactProvider() {
    if (!provider) return;

    if (!accessToken) {
      navigate('/login');
      return;
    }

    setContacting(true);
    setError('');

    try {
      await api.post('/conversations', {
        providerId: provider.id,
      });

      navigate('/messages');
    } catch (error: unknown) {
      setError(
        getErrorMessage(
          error,
          'Could not start a conversation. Please try again.',
        ),
      );
    } finally {
      setContacting(false);
    }
  }

  function startEditingReview() {
    if (!ownReview) return;

    setSelectedRating(ownReview.rating);
    setReviewComment(ownReview.comment ?? '');
    setEditingReview(true);
    setReviewMessage('');
    setReviewError('');

    document
      .getElementById('resident-review-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function cancelEditingReview() {
    setEditingReview(false);
    setSelectedRating(0);
    setReviewComment('');
    setReviewMessage('');
    setReviewError('');
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!provider) return;

    if (!accessToken || !isResident) {
      setReviewError('Only logged-in residents can submit reviews.');
      return;
    }

    if (selectedRating < 1 || selectedRating > 5) {
      setReviewError('Please select a rating from 1 to 5 stars.');
      return;
    }

    setSubmittingReview(true);
    setReviewError('');
    setReviewMessage('');

    const reviewData = {
      providerId: provider.id,
      rating: selectedRating,
      comment: reviewComment.trim(),
    };

    try {
      if (editingReview && ownReview) {
        await api.patch(`/reviews/${ownReview.id}`, {
          rating: reviewData.rating,
          comment: reviewData.comment,
        });

        setReviewMessage('Your review has been updated successfully.');
      } else {
        await api.post('/reviews', reviewData);
        setReviewMessage('Thank you! Your review has been submitted.');
      }

      await refreshProfile();
      setEditingReview(false);
      setSelectedRating(0);
      setReviewComment('');
    } catch (error: unknown) {
      setReviewError(
        getErrorMessage(
          error,
          'Could not submit your review. Please try again.',
        ),
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!provider) return;

    if (!accessToken || !isResident) {
      setReportError('Only logged-in residents can report providers.');
      return;
    }

    if (!reportReason) {
      setReportError('Please select a reason for reporting.');
      return;
    }

    if (reportDescription.trim().length < 10) {
      setReportError('Please provide at least 10 characters of explanation.');
      return;
    }

    setSubmittingReport(true);
    setReportError('');
    setReportMessage('');

    try {
      await api.post('/reports', {
        providerId: provider.id,
        reason: reportReason,
        description: reportDescription.trim(),
      });

      setReportMessage(
        'Your report has been submitted successfully. Thank you for helping keep Skillz Directory safe.',
      );

      setReportReason('');
      setReportDescription('');
      setShowReportForm(false);
    } catch (error: unknown) {
      setReportError(
        getErrorMessage(
          error,
          'Could not submit your report. Please try again.',
        ),
      );
    } finally {
      setSubmittingReport(false);
    }
  }

  function getInitials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  if (loading) {
    return (
      <main className="provider-profile-loading">
        <div className="profile-spinner" />
        <p>Loading provider profile...</p>
      </main>
    );
  }

  if (error && !provider) {
    return (
      <main className="provider-profile-page">
        <div className="profile-error">
          <h2>Profile unavailable</h2>
          <p>{error}</p>
          <button onClick={() => navigate('/providers')}>
            Back to providers
          </button>
        </div>
      </main>
    );
  }

  if (!provider) return null;

  return (
    <main className="provider-profile-page">
      <header className="profile-header">
        <button
          className="profile-brand"
          onClick={() => navigate('/dashboard')}
        >
          <span className="profile-brand-mark">S</span>
          <span>Skillz Directory</span>
        </button>

        <nav className="profile-navigation">
          <button onClick={() => navigate('/dashboard')}>Dashboard</button>
          <button onClick={() => navigate('/providers')}>Find Providers</button>
          <button onClick={() => navigate('/messages')}>Messages</button>
        </nav>
      </header>

      <div className="provider-profile-content">
        <button
          className="profile-back-button"
          onClick={() => navigate('/providers')}
        >
          ← Back to providers
        </button>

        {error && (
          <div className="profile-inline-error" role="alert">
            {error}
          </div>
        )}

        <section className="profile-hero">
          <div className="profile-avatar-large">
            {provider.profileImageUrl && !photoFailed ? (
              <img
                src={getProfileImageUrl(provider.profileImageUrl)}
                alt={`${provider.user?.name || 'Provider'} profile`}
                onError={() => setPhotoFailed(true)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRadius: '50%',
                }}
              />
            ) : (
              getInitials(provider.user?.name || 'Provider')
            )}
          </div>

          <div className="profile-main-information">
            <span className="profile-eyebrow">SERVICE PROFESSIONAL</span>
            <h1>{provider.user?.name || 'Service Provider'}</h1>
            <h2>{provider.occupation || 'Service professional'}</h2>

            <div className="profile-category">
              {provider.category?.name ?? 'Uncategorized'}
            </div>

            <div className="profile-rating">
              <span>★</span>
              <strong>
                {provider.averageRating > 0
                  ? provider.averageRating.toFixed(1)
                  : 'New'}
              </strong>
              <span>
                ({provider.totalReviews}{' '}
                {provider.totalReviews === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          </div>

          <button
            className="profile-contact-button"
            onClick={contactProvider}
            disabled={contacting || (isResident && isBlocked)}
          >
            {contacting
              ? 'Starting conversation...'
              : isBlocked
                ? 'Provider blocked'
                : 'Contact provider'}
            <span>→</span>
          </button>

          {isResident && (
            <button
              type="button"
              className="block-provider-button"
              onClick={toggleProviderBlock}
              disabled={checkingBlockStatus || updatingBlock}
            >
              {checkingBlockStatus
                ? 'Checking...'
                : updatingBlock
                  ? 'Please wait...'
                  : isBlocked
                    ? 'Unblock provider'
                    : 'Block provider'}
            </button>
          )}

          {isResident && (
            <button
              type="button"
              className="report-provider-button"
              onClick={() => {
                setShowReportForm(!showReportForm);
                setReportError('');
                setReportMessage('');
              }}
            >
              Report provider
            </button>
          )}
        </section>

        {blockMessage && (
          <div className="block-success-message" role="status">
            {blockMessage}
          </div>
        )}

        {blockError && (
          <div className="block-error-message" role="alert">
            {blockError}
          </div>
        )}

        {isResident && showReportForm && (
          <section className="profile-panel provider-report-panel">
            <span className="profile-section-eyebrow">
              SAFETY AND FEEDBACK
            </span>
            <h2>Report this provider</h2>

            <p>
              Tell us about your concern. Our administration team will review
              submitted reports.
            </p>

            <form onSubmit={submitReport}>
              <label htmlFor="report-reason">Reason for reporting</label>

              <select
                id="report-reason"
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                required
              >
                <option value="">Select a reason</option>
                <option value="misleading_information">
                  Misleading information
                </option>
                <option value="inappropriate_conduct">
                  Inappropriate conduct
                </option>
                <option value="poor_service">Poor service</option>
                <option value="suspicious_activity">
                  Suspicious activity
                </option>
                <option value="harassment">Harassment</option>
                <option value="other">Other</option>
              </select>

              <label htmlFor="report-description">
                Explain your concern
              </label>

              <textarea
                id="report-description"
                value={reportDescription}
                onChange={(event) =>
                  setReportDescription(event.target.value)
                }
                placeholder="Describe your concern..."
                rows={5}
                minLength={10}
                maxLength={2000}
                required
              />

              <div className="report-form-bottom">
                <small>{reportDescription.length}/2000 characters</small>

                <div className="report-form-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportForm(false);
                      setReportReason('');
                      setReportDescription('');
                      setReportError('');
                    }}
                    disabled={submittingReport}
                  >
                    Cancel
                  </button>

                  <button type="submit" disabled={submittingReport}>
                    {submittingReport ? 'Submitting...' : 'Submit report'}
                  </button>
                </div>
              </div>
            </form>

            {reportError && (
              <div className="report-error-message" role="alert">
                {reportError}
              </div>
            )}
          </section>
        )}

        {reportMessage && (
          <div className="report-success-message" role="status">
            {reportMessage}
          </div>
        )}

        <div className="profile-information-grid">
          <section className="profile-panel profile-about">
            <span className="profile-section-eyebrow">ABOUT</span>
            <h2>Professional overview</h2>
            <p>
              {provider.serviceDescription ||
                'This provider has not added a service description yet.'}
            </p>
          </section>

          <section className="profile-panel profile-details">
            <span className="profile-section-eyebrow">INFORMATION</span>
            <h2>Provider details</h2>

            <div className="profile-detail-row">
              <span>Location</span>
              <strong>{provider.location || 'Not specified'}</strong>
            </div>

            <div className="profile-detail-row">
              <span>Experience</span>
              <strong>{provider.yearsOfExperience} years</strong>
            </div>

            <div className="profile-detail-row">
              <span>Category</span>
              <strong>{provider.category?.name ?? 'Not specified'}</strong>
            </div>

            {provider.phoneNumber && (
              <div className="profile-detail-row">
                <span>Phone</span>
                <strong>{provider.phoneNumber}</strong>
              </div>
            )}
          </section>

          <section className="profile-panel profile-skills">
            <span className="profile-section-eyebrow">EXPERTISE</span>
            <h2>Skills and capabilities</h2>

            {provider.skills.length > 0 ? (
              <div className="profile-skill-list">
                {provider.skills.map((skill) => (
                  <span key={skill.id}>{skill.name}</span>
                ))}
              </div>
            ) : (
              <p>No skills have been listed yet.</p>
            )}
          </section>

          <section className="profile-panel profile-reviews">
            <div className="reviews-heading">
              <div>
                <span className="profile-section-eyebrow">
                  CUSTOMER FEEDBACK
                </span>
                <h2>Reviews and ratings</h2>
              </div>

              <div className="reviews-summary">
                <strong>
                  {provider.averageRating > 0
                    ? provider.averageRating.toFixed(1)
                    : '—'}
                </strong>
                <span>★</span>
                <small>{provider.totalReviews} reviews</small>
              </div>
            </div>

            {isResident && (
              <div className="resident-review-form" id="resident-review-form">
                <div className="review-form-heading">
                  <div>
                    <span className="profile-section-eyebrow">
                      YOUR FEEDBACK
                    </span>
                    <h3>
                      {editingReview
                        ? 'Edit your review'
                        : ownReview
                          ? 'You have reviewed this provider'
                          : 'Rate this provider'}
                    </h3>
                  </div>
                </div>

                {ownReview && !editingReview ? (
                  <div className="existing-review-notice">
                    <p>
                      You have already submitted a review for this provider.
                      You can update your rating or comment.
                    </p>
                    <button
                      type="button"
                      className="review-edit-button"
                      onClick={startEditingReview}
                    >
                      Edit my review
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submitReview}>
                    <label className="review-rating-label">
                      Your rating
                    </label>

                    <div className="interactive-stars">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          type="button"
                          key={star}
                          className={
                            star <= (hoverRating || selectedRating)
                              ? 'rating-star active'
                              : 'rating-star'
                          }
                          onClick={() => setSelectedRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onFocus={() => setHoverRating(star)}
                          onBlur={() => setHoverRating(0)}
                          aria-label={`Rate ${star} out of 5 stars`}
                          aria-pressed={selectedRating === star}
                        >
                          ★
                        </button>
                      ))}
                      <span className="rating-hint">
                        {selectedRating === 0
                          ? 'Select a rating'
                          : `${selectedRating} out of 5 stars`}
                      </span>
                    </div>

                    <label
                      className="review-comment-label"
                      htmlFor="review-comment"
                    >
                      Your comment <span>(optional)</span>
                    </label>

                    <textarea
                      id="review-comment"
                      value={reviewComment}
                      onChange={(event) =>
                        setReviewComment(event.target.value)
                      }
                      placeholder="Share your experience with this provider..."
                      rows={4}
                      maxLength={1000}
                    />

                    <div className="review-form-bottom">
                      <small>{reviewComment.length}/1000 characters</small>

                      <div className="review-form-actions">
                        {editingReview && (
                          <button
                            type="button"
                            className="review-cancel-button"
                            onClick={cancelEditingReview}
                            disabled={submittingReview}
                          >
                            Cancel
                          </button>
                        )}

                        <button
                          type="submit"
                          className="review-submit-button"
                          disabled={submittingReview || selectedRating === 0}
                        >
                          {submittingReview
                            ? 'Submitting...'
                            : editingReview
                              ? 'Update review'
                              : 'Submit review'}
                          {!submittingReview && <span>→</span>}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {reviewMessage && (
                  <div className="review-success-message" role="status">
                    {reviewMessage}
                  </div>
                )}

                {reviewError && (
                  <div className="review-error-message" role="alert">
                    {reviewError}
                  </div>
                )}
              </div>
            )}

            {reviews.length === 0 ? (
              <div className="no-provider-reviews">
                <h3>No reviews yet</h3>
                <p>
                  Customer reviews will appear here when this provider
                  receives feedback.
                </p>
              </div>
            ) : (
              <div className="provider-review-list">
                {reviews.map((review) => (
                  <article className="provider-review" key={review.id}>
                    <div className="review-top-row">
                      <strong>
                        {review.resident?.name ||
                          review.user?.name ||
                          'Resident'}
                      </strong>
                      <span>{formatDate(review.createdAt)}</span>
                    </div>

                    <div
                      className="review-stars"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {'★'.repeat(Math.max(0, Math.min(5, review.rating)))}
                      {'☆'.repeat(
                        5 - Math.max(0, Math.min(5, review.rating)),
                      )}
                    </div>

                    <p>
                      {review.comment || 'No written comment provided.'}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <footer className="profile-footer">
        <strong>SKILLZ DIRECTORY</strong>
        <span>Connecting talent with opportunity.</span>
      </footer>
    </main>
  );
}

export default ProviderProfilePage;
