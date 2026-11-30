
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';

import api from '../services/api';
import './ProvidersPage.css';

interface Category {
  id: string;
  name: string;
}

interface Skill {
  id: string;
  name: string;
}

interface Provider {
  id: string;
  user: {
    id: string;
    name: string;
  };
  category: Category | null;
  skills: Skill[];
  occupation: string;
  serviceDescription: string;
  yearsOfExperience: number;
  location: string;
  phoneNumber: string | null;
  averageRating: number;
  totalReviews: number;
}

interface BlockedProviderEntry {
  id: string;
  provider: Provider;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
  }

  return fallback;
}

function ProvidersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialKeyword = searchParams.get('keyword') ?? '';
  const initialCategoryId = searchParams.get('categoryId') ?? '';

  const token = sessionStorage.getItem('accessToken');
  const storedUser = sessionStorage.getItem('user');

  let userRole = '';

  try {
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      userRole = parsedUser.role ?? '';
    }
  } catch {
    userRole = '';
  }

  const isLoggedIn = Boolean(token);
  const isResident = isLoggedIn && userRole === 'resident';

  const searchEndpoint = isResident
    ? '/providers/search/personalized'
    : '/providers/search';

  const [providers, setProviders] = useState<Provider[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [blockedProviders, setBlockedProviders] = useState<
    BlockedProviderEntry[]
  >([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [unblockingId, setUnblockingId] = useState('');
  const [blockError, setBlockError] = useState('');
  const [blockMessage, setBlockMessage] = useState('');

  const [keyword, setKeyword] = useState(initialKeyword);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [location, setLocation] = useState('');
  const [minExperience, setMinExperience] = useState('');
  const [maxExperience, setMaxExperience] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactingId, setContactingId] = useState('');

  // Load categories and providers.
  useEffect(() => {
    let mounted = true;

    async function loadInitialData() {
      setLoading(true);
      setError('');

      try {
        const params: Record<string, string> = {
          sortBy: 'newest',
        };

        if (initialKeyword.trim()) {
          params.keyword = initialKeyword.trim();
        }

        if (initialCategoryId) {
          params.categoryId = initialCategoryId;
        }

        const [providerResponse, categoryResponse] = await Promise.all([
          api.get<Provider[]>(searchEndpoint, { params }),
          api.get<Category[]>('/categories'),
        ]);

        if (mounted) {
          setProviders(providerResponse.data);
          setCategories(categoryResponse.data);
        }
      } catch (error: unknown) {
        if (mounted) {
          setError(
            getErrorMessage(
              error,
              'Could not load providers. Please try again.',
            ),
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void loadInitialData();

    return () => {
      mounted = false;
    };
  }, [initialKeyword, initialCategoryId, searchEndpoint]);

  // Load blocked providers for the resident.
  useEffect(() => {
    if (!isResident) {
      return;
    }

    let mounted = true;

    async function loadBlockedProviders() {
      setBlockedLoading(true);
      setBlockError('');

      try {
        const response = await api.get<BlockedProviderEntry[]>('/blocks');

        if (mounted) {
          setBlockedProviders(response.data);
        }
      } catch (error: unknown) {
        if (mounted) {
          setBlockError(
            getErrorMessage(
              error,
              'Could not load your blocked providers.',
            ),
          );
        }
      } finally {
        if (mounted) {
          setBlockedLoading(false);
        }
      }
    }

    void loadBlockedProviders();

    return () => {
      mounted = false;
    };
  }, [isResident]);

  // Search providers using the selected filters.
  async function searchProviders(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    setLoading(true);
    setError('');

    const params: Record<string, string | number> = {
      sortBy,
    };

    if (keyword.trim()) {
      params.keyword = keyword.trim();
    }

    if (categoryId) {
      params.categoryId = categoryId;
    }

    if (location.trim()) {
      params.location = location.trim();
    }

    if (minExperience !== '') {
      params.minExperience = Number(minExperience);
    }

    if (maxExperience !== '') {
      params.maxExperience = Number(maxExperience);
    }

    try {
      const response = await api.get<Provider[]>(searchEndpoint, {
        params,
      });

      setProviders(response.data);

      const newSearchParams: Record<string, string> = {};

      if (keyword.trim()) {
        newSearchParams.keyword = keyword.trim();
      }

      if (categoryId) {
        newSearchParams.categoryId = categoryId;
      }

      setSearchParams(newSearchParams);
    } catch (error: unknown) {
      setError(
        getErrorMessage(
          error,
          'Provider search failed. Please try again.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  // Clear all filters and reload the provider directory.
  async function clearFilters() {
    setKeyword('');
    setCategoryId('');
    setLocation('');
    setMinExperience('');
    setMaxExperience('');
    setSortBy('newest');

    setSearchParams({});

    setLoading(true);
    setError('');

    try {
      const response = await api.get<Provider[]>(searchEndpoint, {
        params: { sortBy: 'newest' },
      });

      setProviders(response.data);
    } catch (error: unknown) {
      setError(
        getErrorMessage(
          error,
          'Could not load providers. Please try again.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  // Unblock a provider.
  async function unblockProvider(providerId: string) {
    const confirmed = window.confirm(
      'Are you sure you want to unblock this provider?',
    );

    if (!confirmed) return;

    setUnblockingId(providerId);
    setBlockError('');
    setBlockMessage('');

    try {
      await api.delete(`/blocks/${providerId}`);

      setBlockedProviders((previous) =>
        previous.filter((entry) => entry.provider.id !== providerId),
      );

      setBlockMessage('Provider successfully unblocked.');
    } catch (error: unknown) {
      setBlockError(
        getErrorMessage(
          error,
          'Could not unblock this provider. Please try again.',
        ),
      );
    } finally {
      setUnblockingId('');
    }
  }

  // Start a conversation with a provider.
  async function contactProvider(providerId: string) {
    const currentToken = sessionStorage.getItem('accessToken');

    if (!currentToken) {
      navigate('/login');
      return;
    }

    setContactingId(providerId);
    setError('');

    try {
      await api.post('/conversations', { providerId });
      navigate('/messages');
    } catch (error: unknown) {
      setError(
        getErrorMessage(
          error,
          'Could not start a conversation. Please try again.',
        ),
      );
    } finally {
      setContactingId('');
    }
  }

  // Generate initials for provider avatars.
  function getInitials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  return (
    <main className="providers-page">
      <header className="providers-header">
        <div
          className="providers-brand"
          onClick={() => navigate('/')}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter') navigate('/');
          }}
        >
          <div className="providers-brand-mark">S</div>
          <span>Skillz Directory</span>
        </div>

        <nav className="providers-navigation">
          {isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
              >
                Dashboard
              </button>

              <button
                type="button"
                onClick={() => navigate('/messages')}
              >
                Messages
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
              >
                Sign in
              </button>

              <button
                type="button"
                onClick={() => navigate('/register')}
              >
                Create account
              </button>
            </>
          )}
        </nav>
      </header>

      <section className="providers-hero">
        <div className="providers-hero-content">
          <span className="providers-eyebrow">
            SKILLS. CONNECTIONS. OPPORTUNITIES.
          </span>

          <h1>Find the right professional for the job.</h1>

          <p>
            Discover skilled service providers, explore their experience
            and connect with professionals in your community.
          </p>

          <div className="providers-hero-stats">
            <div>
              <strong>{providers.length}</strong>
              <span>Providers displayed</span>
            </div>

            <div>
              <strong>{categories.length}</strong>
              <span>Service categories</span>
            </div>
          </div>
        </div>

        <div className="providers-hero-decoration" aria-hidden="true">
          <div className="hero-decoration-circle">
            <span>Find</span>
            <strong>Skills</strong>
            <span>That work for you</span>
          </div>
        </div>
      </section>

      <section className="provider-search-section">
        <div className="search-section-heading">
          <div>
            <span className="section-eyebrow">DISCOVER TALENT</span>
            <h2>Search professionals</h2>
            <p>
              Use the filters below to find the right service provider.
            </p>
          </div>
        </div>

        <form onSubmit={searchProviders}>
          <div className="provider-filter-grid">
            <div className="provider-filter">
              <label htmlFor="keyword">Keyword</label>
              <input
                id="keyword"
                type="text"
                placeholder="Name or service..."
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
              />
            </div>

            <div className="provider-filter">
              <label htmlFor="category">Service category</label>
              <select
                id="category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">All categories</option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="provider-filter">
              <label htmlFor="location">Location</label>
              <input
                id="location"
                type="text"
                placeholder="e.g. Blantyre"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
              />
            </div>

            <div className="provider-filter">
              <label htmlFor="minExperience">
                Minimum experience
              </label>
              <input
                id="minExperience"
                type="number"
                min="0"
                max="60"
                placeholder="Minimum years"
                value={minExperience}
                onChange={(event) =>
                  setMinExperience(event.target.value)
                }
              />
            </div>

            <div className="provider-filter">
              <label htmlFor="maxExperience">
                Maximum experience
              </label>
              <input
                id="maxExperience"
                type="number"
                min="0"
                max="60"
                placeholder="Maximum years"
                value={maxExperience}
                onChange={(event) =>
                  setMaxExperience(event.target.value)
                }
              />
            </div>

            <div className="provider-filter">
              <label htmlFor="sortBy">Sort results by</label>
              <select
                id="sortBy"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="newest">Newest</option>
                <option value="name">Name</option>
                <option value="experience">Experience</option>
                <option value="rating">Rating</option>
              </select>
            </div>
          </div>

          <div className="provider-search-actions">
            <button
              className="provider-search-button"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Searching...' : 'Search providers'}
            </button>

            <button
              className="provider-clear-button"
              type="button"
              onClick={clearFilters}
              disabled={loading}
            >
              Clear filters
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div className="providers-error" role="alert">
          {error}
        </div>
      )}

      {/* Residents can manage providers they have blocked. */}
      {isResident && (
        <section className="blocked-providers-section">
          <div className="provider-results-heading">
            <div>
              <span className="section-eyebrow">YOUR ACCOUNT</span>
              <h2>Blocked providers</h2>
              <p>
                Manage the providers you have chosen to block.
              </p>
            </div>

            <span className="provider-count">
              {blockedProviders.length} blocked
            </span>
          </div>

          {blockError && (
            <div className="providers-error" role="alert">
              {blockError}
            </div>
          )}

          {blockMessage && (
            <p className="block-success-message" role="status">
              {blockMessage}
            </p>
          )}

          {blockedLoading ? (
            <p className="blocked-providers-empty">
              Loading blocked providers...
            </p>
          ) : blockedProviders.length === 0 ? (
            <div className="blocked-providers-empty">
              <h3>No blocked providers</h3>
              <p>
                Providers you block will appear here. You can unblock
                them whenever you choose.
              </p>
            </div>
          ) : (
            <div className="blocked-providers-grid">
              {blockedProviders.map((entry) => {
                const provider = entry.provider;

                return (
                  <article
                    className="blocked-provider-card"
                    key={entry.id}
                  >
                    <div className="blocked-provider-information">
                      <div className="provider-avatar">
                        {getInitials(
                          provider.user?.name || 'Provider',
                        )}
                      </div>

                      <div>
                        <h3>
                          {provider.user?.name || 'Service Provider'}
                        </h3>

                        <p>
                          {provider.occupation ||
                            'Service professional'}
                        </p>

                        <span>
                          {provider.category?.name ??
                            'Uncategorized'}
                        </span>
                      </div>
                    </div>

                    <div className="blocked-provider-actions">
                      <button
                        type="button"
                        className="view-provider-button"
                        onClick={() =>
                          navigate(`/providers/${provider.id}`)
                        }
                      >
                        View profile
                      </button>

                      <button
                        type="button"
                        className="unblock-provider-button"
                        onClick={() =>
                          void unblockProvider(provider.id)
                        }
                        disabled={unblockingId === provider.id}
                      >
                        {unblockingId === provider.id
                          ? 'Unblocking...'
                          : 'Unblock'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="provider-results-section">
        <div className="provider-results-heading">
          <div>
            <span className="section-eyebrow">
              YOUR NEXT CONNECTION
            </span>
            <h2>Available professionals</h2>
            <p>
              Explore the people offering services in your community.
            </p>
          </div>

          <span className="provider-count">
            {providers.length} found
          </span>
        </div>

        {loading ? (
          <div className="providers-loading">
            <div className="providers-spinner" />
            <p>Finding service providers...</p>
          </div>
        ) : providers.length === 0 ? (
          <div className="providers-empty">
            <div className="empty-icon">⌕</div>
            <h3>No providers found</h3>
            <p>
              Try changing your search filters or check again later.
            </p>

            <button type="button" onClick={clearFilters}>
              Clear search filters
            </button>
          </div>
        ) : (
          <div className="providers-grid">
            {providers.map((provider) => (
              <article className="provider-card" key={provider.id}>
                <div className="provider-card-top">
                  <div className="provider-avatar">
                    {getInitials(provider.user?.name || 'Provider')}
                  </div>

                  <div className="provider-identity">
                    <h3>
                      {provider.user?.name || 'Service Provider'}
                    </h3>
                    <p>
                      {provider.occupation || 'Service professional'}
                    </p>
                  </div>

                  <span className="provider-rating">
                    <span aria-hidden="true">★</span>
                    {provider.averageRating > 0
                      ? provider.averageRating.toFixed(1)
                      : 'New'}
                  </span>
                </div>

                <div className="provider-category">
                  {provider.category?.name ?? 'Uncategorized'}
                </div>

                <p className="provider-description">
                  {provider.serviceDescription ||
                    'Contact this provider to learn more about their services.'}
                </p>

                <div className="provider-details">
                  <div>
                    <span className="detail-icon">⌖</span>
                    <span>
                      {provider.location || 'Location not specified'}
                    </span>
                  </div>

                  <div>
                    <span className="detail-icon">◷</span>
                    <span>
                      {provider.yearsOfExperience} years experience
                    </span>
                  </div>

                  <div>
                    <span className="detail-icon">☆</span>
                    <span>
                      {provider.totalReviews} review
                      {provider.totalReviews === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {provider.skills && provider.skills.length > 0 && (
                  <div className="provider-skills">
                    <strong>Skills</strong>

                    <div className="provider-skill-list">
                      {provider.skills.slice(0, 5).map((skill) => (
                        <span key={skill.id}>{skill.name}</span>
                      ))}

                      {provider.skills.length > 5 && (
                        <span>
                          +{provider.skills.length - 5} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="provider-card-actions">
                  <button
                    className="view-provider-button"
                    type="button"
                    onClick={() =>
                      navigate(`/providers/${provider.id}`)
                    }
                  >
                    View profile
                  </button>

                  <button
                    className="contact-provider-button"
                    type="button"
                    onClick={() => contactProvider(provider.id)}
                    disabled={contactingId === provider.id}
                  >
                    {contactingId === provider.id
                      ? 'Starting conversation...'
                      : 'Contact provider'}

                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="providers-footer">
        <strong>SKILLZ DIRECTORY</strong>
        <span>Connecting talent with opportunity.</span>
      </footer>
    </main>
  );
}

export default ProvidersPage;
