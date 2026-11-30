
import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import api from '../services/api';
import './ProviderDashboardSection.css';

interface Option {
  id: string;
  name?: string;
  title?: string;
  isActive?: boolean;
}

interface ProviderProfile {
  id: string;
  occupation: string;
  serviceDescription: string;
  yearsOfExperience: number;
  location: string;
  phoneNumber?: string | null;
  profileImageUrl?: string | null;
  approvalStatus: string;
  category: Option;
  skills: Option[];
}

interface ProfileForm {
  occupation: string;
  serviceDescription: string;
  yearsOfExperience: string;
  location: string;
  categoryId: string;
}

const emptyForm: ProfileForm = {
  occupation: '',
  serviceDescription: '',
  yearsOfExperience: '0',
  location: '',
  categoryId: '',
};

function getErrorMessage(error: unknown): string {
  const message = (
    error as {
      response?: {
        data?: {
          message?: string | string[];
        };
      };
    }
  )?.response?.data?.message;

  return Array.isArray(message)
    ? message.join(', ')
    : message || 'Something went wrong. Please try again.';
}

function getOptionName(option: Option): string {
  return option.name || option.title || option.id;
}

function getApiOrigin(): string {
  const baseURL = api.defaults.baseURL || 'http://localhost:3000/api';
  return baseURL.replace(/\/api\/?$/, '');
}

function getImageUrl(path?: string | null): string {
  if (!path) return '';

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${getApiOrigin()}${path.startsWith('/') ? '' : '/'}${path}`;
}

function ProviderDashboardSection() {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [categories, setCategories] = useState<Option[]>([]);
  const [skills, setSkills] = useState<Option[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [form, setForm] = useState<ProfileForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');

  // Release temporary browser image URLs when they are replaced
  // or when this component is removed.
  useEffect(() => {
    return () => {
      if (photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [categoryResult, skillResult, profileResult] =
          await Promise.allSettled([
            api.get('/categories'),
            api.get('/skills'),
            api.get<ProviderProfile>('/providers/me'),
          ]);

        if (!active) return;

        if (categoryResult.status === 'fulfilled') {
          setCategories(
            Array.isArray(categoryResult.value.data)
              ? categoryResult.value.data
              : [],
          );
        }

        if (skillResult.status === 'fulfilled') {
          setSkills(
            Array.isArray(skillResult.value.data)
              ? skillResult.value.data
              : [],
          );
        }

        if (profileResult.status === 'fulfilled') {
          const provider = profileResult.value.data;

          setProfile(provider);

          setForm({
            occupation: provider.occupation || '',
            serviceDescription: provider.serviceDescription || '',
            yearsOfExperience: String(
              provider.yearsOfExperience ?? 0,
            ),
            location: provider.location || '',
            categoryId: provider.category?.id || '',
          });

          setSelectedSkills(
            provider.skills?.map((skill) => skill.id) || [],
          );
        } else {
          const status = (
            profileResult.reason as {
              response?: { status?: number };
            }
          )?.response?.status;

          if (status !== 404) {
            setError(getErrorMessage(profileResult.reason));
          }
        }

        if (
          categoryResult.status === 'rejected' ||
          skillResult.status === 'rejected'
        ) {
          setError(
            'Could not load categories or skills. Please refresh the page.',
          );
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  function updateField(field: keyof ProfileForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSaveProfile(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError('');
    setSuccess('');

    const experience = Number(form.yearsOfExperience);

    if (
      !Number.isInteger(experience) ||
      experience < 0 ||
      experience > 60
    ) {
      setError('Years of experience must be between 0 and 60.');
      return;
    }

    if (!form.categoryId) {
      setError('Please select a service category.');
      return;
    }

    const payload = {
      occupation: form.occupation.trim(),
      serviceDescription: form.serviceDescription.trim(),
      yearsOfExperience: experience,
      location: form.location.trim(),
      categoryId: form.categoryId,
    };

    if (
      !payload.occupation ||
      payload.serviceDescription.length < 20 ||
      !payload.location
    ) {
      setError(
        'Please complete all fields. Your service description must contain at least 20 characters.',
      );
      return;
    }

    try {
      setSaving(true);

      const response = profile
        ? await api.patch<ProviderProfile>(
            '/providers/me',
            payload,
          )
        : await api.post<ProviderProfile>(
            '/providers',
            payload,
          );

      setProfile(response.data);

      setSuccess(
        profile
          ? 'Your provider profile has been updated successfully.'
          : 'Your provider profile has been created successfully. You can now upload your photo and select your skills.',
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');
    setSuccess('');

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Your profile photo must not exceed 5 MB.');
      event.target.value = '';
      return;
    }

    if (!profile) {
      setError(
        'Create your provider profile before uploading a photo.',
      );
      event.target.value = '';
      return;
    }

    // Display the selected image immediately.
    const preview = URL.createObjectURL(file);
    setPhotoPreview(preview);

    const data = new FormData();
    data.append('photo', file);

    try {
      setUploading(true);

      await api.post('/providers/me/photo', data);

      // Retrieve the latest saved profile from the backend.
      let updatedProfile: ProviderProfile | null = null;

      try {
        const latestResponse =
          await api.get<ProviderProfile>('/providers/me');

        updatedProfile = latestResponse.data;
      } catch {
        // The upload may have succeeded even if refreshing the
        // profile failed. Keep the selected image visible.
      }

      if (updatedProfile) {
        setProfile(updatedProfile);
      }

      if (updatedProfile?.profileImageUrl) {
        // The saved image URL is available, so use it instead
        // of the temporary browser preview.
        setPhotoPreview('');
      }

      setSuccess(
        updatedProfile?.profileImageUrl
          ? 'Your profile photo has been uploaded successfully.'
          : 'Your photo was uploaded. The preview will remain visible while the saved image is being confirmed.',
      );
    } catch (err) {
      setError(getErrorMessage(err));

      // Keep the preview visible so the selected image does not
      // disappear immediately after a failed upload.
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  }

  function toggleSkill(skillId: string) {
    setSelectedSkills((previous) =>
      previous.includes(skillId)
        ? previous.filter((id) => id !== skillId)
        : [...previous, skillId],
    );
  }

  async function handleSaveSkills() {
    if (!profile) {
      setError(
        'Create your provider profile before selecting skills.',
      );
      return;
    }

    setError('');
    setSuccess('');

    try {
      setSavingSkills(true);

      await api.post('/skills/me', {
        skillIds: selectedSkills,
      });

      setSuccess('Your professional skills have been saved successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingSkills(false);
    }
  }

  const imageUrl = getImageUrl(profile?.profileImageUrl);
  const displayedImage = photoPreview || imageUrl;

  if (loading) {
    return (
      <section className="provider-management">
        <div className="provider-loading">
          Loading your professional profile...
        </div>
      </section>
    );
  }

  return (
    <section className="provider-management">
      <div className="provider-management-heading">
        <div>
          <span className="section-eyebrow">
            PROFESSIONAL WORKSPACE
          </span>

          <h2>Manage your provider profile</h2>

          <p>
            Present your services, update your information and
            manage the skills you offer.
          </p>
        </div>

        {profile && (
          <span
            className={`approval-status ${profile.approvalStatus}`}
          >
            {profile.approvalStatus}
          </span>
        )}
      </div>

      {error && (
        <div
          className="provider-alert error-alert"
          role="alert"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          className="provider-alert success-alert"
          role="status"
        >
          {success}
        </div>
      )}

      <div className="provider-management-grid">
        <div className="provider-panel provider-photo-panel">
          <h3>Professional photo</h3>

          <p>
            Use a clear photo to help people recognise your profile.
          </p>

          <div className="provider-photo-preview">
            {displayedImage ? (
              <img
                src={displayedImage}
                alt="Provider profile"
              />
            ) : (
              <span>
                {form.occupation
                  ? form.occupation.charAt(0).toUpperCase()
                  : 'S'}
              </span>
            )}
          </div>

          <label className="provider-upload-button">
            {uploading
              ? 'Uploading photo...'
              : 'Choose profile photo'}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              disabled={uploading || !profile}
            />
          </label>

          <small>
            JPG, PNG or WebP. Maximum size: 5 MB.
          </small>

          {!profile && (
            <small>
              Create your profile before uploading a photo.
            </small>
          )}
        </div>

        <div className="provider-panel provider-profile-panel">
          <h3>
            {profile
              ? 'Edit your profile'
              : 'Create your provider profile'}
          </h3>

          <p>
            Keep your professional information accurate and up to date.
          </p>

          <form onSubmit={handleSaveProfile}>
            <div className="provider-form-grid">
              <label>
                Occupation

                <input
                  type="text"
                  maxLength={150}
                  value={form.occupation}
                  onChange={(event) =>
                    updateField('occupation', event.target.value)
                  }
                  placeholder="e.g. Electrician"
                  required
                />
              </label>

              <label>
                Years of experience

                <input
                  type="number"
                  min={0}
                  max={60}
                  step={1}
                  value={form.yearsOfExperience}
                  onChange={(event) =>
                    updateField(
                      'yearsOfExperience',
                      event.target.value,
                    )
                  }
                  required
                />
              </label>

              <label className="provider-full-width">
                Service description

                <textarea
                  minLength={20}
                  value={form.serviceDescription}
                  onChange={(event) =>
                    updateField(
                      'serviceDescription',
                      event.target.value,
                    )
                  }
                  placeholder="Describe the services you provide and your professional experience..."
                  rows={5}
                  required
                />

                <small>At least 20 characters.</small>
              </label>

              <label>
                Location

                <input
                  type="text"
                  maxLength={100}
                  value={form.location}
                  onChange={(event) =>
                    updateField('location', event.target.value)
                  }
                  placeholder="e.g. Blantyre"
                  required
                />
              </label>

              <label>
                Service category

                <select
                  value={form.categoryId}
                  onChange={(event) =>
                    updateField('categoryId', event.target.value)
                  }
                  required
                >
                  <option value="">Select a category</option>

                  {categories
                    .filter(
                      (category) => category.isActive !== false,
                    )
                    .map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {getOptionName(category)}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <button
              className="provider-save-button"
              type="submit"
              disabled={saving}
            >
              {saving
                ? 'Saving profile...'
                : profile
                  ? 'Save profile changes'
                  : 'Create provider profile'}
            </button>
          </form>
        </div>
      </div>

      <div className="provider-panel provider-skills-panel">
        <div>
          <h3>Your professional skills</h3>

          <p>
            Select the skills that represent the services you offer.
          </p>
        </div>

        {!profile ? (
          <p className="provider-skills-notice">
            Create your provider profile before selecting skills.
          </p>
        ) : skills.length === 0 ? (
          <p className="provider-skills-notice">
            No skills are currently available.
          </p>
        ) : (
          <>
            <div className="provider-skills-list">
              {skills
                .filter(
                  (skill) => skill.isActive !== false,
                )
                .map((skill) => (
                  <label
                    key={skill.id}
                    className="provider-skill-option"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSkills.includes(skill.id)}
                      onChange={() => toggleSkill(skill.id)}
                    />

                    <span>{getOptionName(skill)}</span>
                  </label>
                ))}
            </div>

            <button
              className="provider-save-button"
              type="button"
              onClick={handleSaveSkills}
              disabled={savingSkills}
            >
              {savingSkills
                ? 'Saving skills...'
                : 'Save selected skills'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export default ProviderDashboardSection;
