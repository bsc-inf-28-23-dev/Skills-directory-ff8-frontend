
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import api from '../services/api';

import './HomePage.css';

interface Category {
  id: string;
  name: string;
}

interface Provider {
  id: string;
  user: {
    name: string;
  };
  occupation: string;
  location: string;
  averageRating: number;
  category: Category;
}

// Category images are selected according to the category name.
const categoryImages: Record<string, string> = {
  plumbing:
    'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=700',
  cleaning:
    'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=700',
  electrical:
    'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=700',
  construction:
    'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=700',
  gardening:
    'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=700',
  catering:
    'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=700',
  beauty:
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=700',
  hair:
    'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=700',
  photography:
    'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=700',
  tailoring:
    'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=700',
  transport:
    'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=700',
  tutoring:
    'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=700',
  carpentry:
    'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=700',
  painting:
    'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=700',
};

const fallbackImage =
  'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=700';

function getCategoryImage(name: string) {
  const categoryName = name.toLowerCase();

  const matchingCategory = Object.keys(categoryImages).find((keyword) =>
    categoryName.includes(keyword),
  );

  return matchingCategory
    ? categoryImages[matchingCategory]
    : fallbackImage;
}

function HomePage() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [keyword, setKeyword] = useState('');

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadHomepageData() {
      try {
        const [categoryResponse, providerResponse] = await Promise.all([
          api.get<Category[]>('/categories'),
          api.get<Provider[]>('/providers/search'),
        ]);

        if (mounted) {
          setCategories(categoryResponse.data);
          setProviders(providerResponse.data.slice(0, 4));
        }
      } catch (error) {
        console.error('Could not load homepage data:', error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void loadHomepageData();

    return () => {
      mounted = false;
    };
  }, []);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const searchTerm = keyword.trim();

    if (!searchTerm) {
      navigate('/providers');
      return;
    }

    navigate(`/providers?keyword=${encodeURIComponent(searchTerm)}`);
  }

  function handleCategoryClick(categoryId: string) {
    navigate(`/providers?categoryId=${encodeURIComponent(categoryId)}`);
  }

  return (
    <main className="homepage">
      {/* NAVIGATION */}
      <header className="home-navbar">
        <button
          className="home-brand"
          onClick={() => navigate('/')}
          type="button"
        >
          <span className="home-brand-mark">S</span>
          <span>
            <strong>Skillz</strong>
            <small>DIRECTORY</small>
          </span>
        </button>

        <nav className="home-navigation">
          <a href="#categories">Categories</a>
          <a href="#professionals">Professionals</a>
        </nav>

        <div className="home-auth-actions">
          <button
            className="home-login-button"
            onClick={() => navigate('/login')}
            type="button"
          >
            Sign in
          </button>

          <button
            className="home-register-button"
            onClick={() => navigate('/register')}
            type="button"
          >
            Create account
          </button>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="home-hero">
        <div className="home-hero-content">
          <span className="home-eyebrow">
            SKILLS. CONNECTIONS. OPPORTUNITIES.
          </span>

          <h1>
            Find the right skills.
            <span> Get the job done.</span>
          </h1>

          <p>
            Discover skilled professionals, explore services and connect
            with people who can bring your ideas to life.
          </p>

          <form className="home-search-form" onSubmit={handleSearch}>
            <span className="home-search-icon">⌕</span>

            <input
              type="search"
              placeholder="What service are you looking for?"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              aria-label="Search for a service"
            />

            <button type="submit">Search</button>
          </form>

          <div className="home-popular-searches">
            <span>Popular:</span>
            {['Plumbing', 'Cleaning', 'Electrical', 'Carpentry'].map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    navigate(
                      `/providers?keyword=${encodeURIComponent(item)}`,
                    );
                  }}
                >
                  {item}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="home-hero-image">
          <img
            src="/images/skillz-professional.jpg"
            alt="Professional offering services"
          />

          <div className="home-image-caption">
            <strong>Talent in your community</strong>
            <span>Discover skills. Make connections.</span>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="home-categories" id="categories">
        <div className="home-section-heading">
          <div>
            <span className="home-section-eyebrow">EXPLORE SERVICES</span>
            <h2>Browse service categories</h2>
            <p>
              Find the right professional by exploring available service
              categories.
            </p>
          </div>

          <button
            type="button"
            className="home-view-all"
            onClick={() => navigate('/providers')}
          >
            View all services →
          </button>
        </div>

        {loading ? (
          <p className="home-loading">Loading service categories...</p>
        ) : categories.length === 0 ? (
          <p className="home-empty">
            No service categories are available yet.
          </p>
        ) : (
          <div className="home-category-grid">
            {categories.map((category) => (
              <button
                className="home-category-card"
                key={category.id}
                type="button"
                onClick={() => handleCategoryClick(category.id)}
              >
                <img
                  src={getCategoryImage(category.name)}
                  alt={`${category.name} services`}
                  loading="lazy"
                />

                <span className="home-category-overlay" />

                <span className="home-category-name">
                  {category.name}
                </span>

                <span className="home-category-arrow">↗</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* FEATURED PROFESSIONALS */}
      <section className="home-professionals" id="professionals">
        <div className="home-section-heading">
          <div>
            <span className="home-section-eyebrow">
              MEET THE PROFESSIONALS
            </span>
            <h2>Discover available professionals</h2>
            <p>
              Explore skilled people offering services in your community.
            </p>
          </div>

          <button
            type="button"
            className="home-view-all"
            onClick={() => navigate('/providers')}
          >
            Explore directory →
          </button>
        </div>

        {loading ? (
          <p className="home-loading">Loading professionals...</p>
        ) : providers.length === 0 ? (
          <div className="home-no-providers">
            <h3>New opportunities start here.</h3>
            <p>
              There are no approved professionals to display yet.
              Check back as more providers join the directory.
            </p>
          </div>
        ) : (
          <div className="home-professional-grid">
            {providers.map((provider) => (
              <article
                className="home-professional-card"
                key={provider.id}
              >
                <div className="home-professional-avatar">
                  {(provider.user?.name || 'P')
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="home-professional-info">
                  <h3>{provider.user?.name || 'Service Provider'}</h3>
                  <span>{provider.occupation}</span>

                  <p>
                    {provider.category?.name || 'Professional service'}
                  </p>

                  <small>
                    <span>⌖</span> {provider.location || 'Location not specified'}
                  </small>
                </div>

                <div className="home-professional-rating">
                  ★{' '}
                  {provider.averageRating > 0
                    ? provider.averageRating.toFixed(1)
                    : 'New'}
                </div>

                <button
                  type="button"
                  className="home-profile-button"
                  onClick={() => navigate(`/providers/${provider.id}`)}
                >
                  View profile →
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CALL TO ACTION */}
      <section className="home-cta">
        <div>
          <span>ARE YOU A SERVICE PROVIDER?</span>
          <h2>Turn your skills into opportunities.</h2>
          <p>
            Create your professional profile and help people discover
            the services you offer.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/register')}
        >
          Join Skillz Directory →
        </button>
      </section>

      {/* FOOTER */}
      <footer className="home-footer">
        <div>
          <strong>SKILLZ DIRECTORY</strong>
          <p>Connecting skills with opportunities.</p>
        </div>

        <span>© {new Date().getFullYear()} Skillz Directory</span>
      </footer>
    </main>
  );
}

export default HomePage;
