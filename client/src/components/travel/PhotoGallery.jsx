import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ApiState from '../common/ApiState';
import SectionHeading from '../common/SectionHeading';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { deletePhoto, getPhotos, resolveMediaUrl, uploadPhoto } from '../../services/api';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

export default function PhotoGallery({ targetType = 'Place', targetId, targetName = 'this location' }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const fileInputRef = useRef(null);

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!targetId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    getPhotos({ targetType, targetId })
      .then((data) => {
        if (active) setPhotos(data.photos || []);
      })
      .catch(() => {
        if (active) setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetType, targetId, reloadKey]);

  function handleFileChange(event) {
    setUploadError('');
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError('Please select a JPEG, PNG, or WebP image.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError('Image must be 2 MB or smaller.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload(event) {
    event.preventDefault();
    if (!selectedFile) {
      setUploadError('Choose an image file first.');
      return;
    }
    setUploading(true);
    setUploadError('');
    try {
      const data = await uploadPhoto({
        targetType,
        targetId,
        caption: caption.trim(),
        file: selectedFile,
      });
      setPhotos((current) => [data.photo, ...current]);
      setCaption('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      notify('Photo uploaded!', 'success');
    } catch (err) {
      setUploadError(err?.message || 'Unable to upload photo.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(photoId) {
    try {
      await deletePhoto(photoId);
      setPhotos((current) => current.filter((p) => p._id !== photoId));
      notify('Photo removed.', 'info');
    } catch (err) {
      notify(err?.message || 'Unable to delete photo.', 'error');
    }
  }

  return (
    <section className="place-related-section photo-gallery-section" aria-labelledby="photo-gallery-title">
      <SectionHeading
        id="photo-gallery-title"
        eyebrow="Traveler photography"
        title={`Photos of ${targetName}`}
        description="Real photos shared by RoveIndia travelers (JPEG, PNG, or WebP, max 2 MB)."
      />

      {!user ? (
        <div className="review-auth-prompt">
          <p>Have a photo from {targetName}?</p>
          <Link className="bv-button bv-button--secondary" to="/login" state={{ from: location }}>
            Sign in to upload
          </Link>
        </div>
      ) : (
        <form className="photo-upload-form" onSubmit={handleUpload}>
          <label>
            <span>Photo (JPEG, PNG, WebP · max 2 MB)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
            />
          </label>
          <label>
            <span>Caption (optional)</span>
            <input
              className="bv-input"
              maxLength={240}
              placeholder="e.g. Early morning light at the entrance"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={uploading || !selectedFile}>
            {uploading ? 'Uploading…' : 'Upload Photo'}
          </Button>
          {uploadError && <p className="auth-form__error photo-upload-form__error" role="alert">{uploadError}</p>}
        </form>
      )}

      <ApiState
        loading={loading}
        error={error}
        empty={!photos.length}
        loadingMessage="Loading traveler photos…"
        emptyMessage="No community photos uploaded here yet."
        onRetry={() => setReloadKey((k) => k + 1)}
      >
        <div className="photo-gallery-grid">
          {photos.map((photo) => {
            const isOwner = user && (photo.userId?._id === user._id || photo.userId?._id === user.id);
            return (
              <figure className="photo-gallery-card" key={photo._id}>
                <img src={resolveMediaUrl(photo.url)} alt={photo.caption || `Traveler photo of ${targetName}`} loading="lazy" />
                <figcaption>
                  <span>{photo.caption || `Shared by ${photo.userId?.name || 'Traveler'}`}</span>
                  {isOwner && (
                    <button type="button" onClick={() => handleDelete(photo._id)}>Delete</button>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </ApiState>
    </section>
  );
}
