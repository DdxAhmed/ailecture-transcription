import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { Translations } from '../i18n/translations';
import { isSupportedAudioFile } from '../lib/audio';
import { formatBytes, formatDurationClock } from '../lib/format';
import type { SelectedAudioInfo, UiLanguage } from '../types';

interface FilePickerProps {
  t: Translations;
  uiLanguage: UiLanguage;
  selectedAudio: SelectedAudioInfo | null;
  disabled: boolean;
  onFileSelected: (file: File) => void;
  onRemoveFile: () => void;
}

const ACCEPTED_AUDIO =
  '.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.webm,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/flac,audio/webm,video/mp4';

export function FilePicker({
  t,
  uiLanguage,
  selectedAudio,
  disabled,
  onFileSelected,
  onRemoveFile,
}: FilePickerProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const validateAndEmit = (file: File) => {
    setValidationError(null);
    if (file.size === 0) {
      setValidationError(t.upload.validationEmpty);
      return;
    }
    if (!isSupportedAudioFile(file)) {
      setValidationError(t.upload.validationUnsupported);
      return;
    }
    onFileSelected(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndEmit(file);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndEmit(file);
  };

  return (
    <div className="upload-block">
      <input
        ref={inputRef}
        id="lecture-audio-input"
        type="file"
        className="visually-hidden-input"
        accept={ACCEPTED_AUDIO}
        disabled={disabled}
        onChange={handleInputChange}
      />

      {!selectedAudio ? (
        <label
          htmlFor="lecture-audio-input"
          className={`upload-dropzone ${isDragOver ? 'is-dragover' : ''} ${
            disabled ? 'is-disabled' : ''
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <span className="upload-icon-circle" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </span>
          <span className="upload-drop-title">{t.upload.dropTitle}</span>
          <span className="upload-drop-subtitle">{t.upload.dropSubtitle}</span>
          <span className="btn btn-secondary btn-sm upload-browse-pill">
            {t.upload.browseBtn}
          </span>
        </label>
      ) : (
        <div
          className={`selected-file-card ${isDragOver ? 'is-dragover' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="selected-file-main">
            <span className="file-type-avatar" dir="ltr">
              {selectedAudio.format}
            </span>
            <div className="selected-file-meta">
              <strong className="selected-file-name" dir="auto">
                {selectedAudio.name}
              </strong>
              <div className="selected-file-chips">
                <span>
                  {t.upload.fileMetaFormat}: <bdi dir="ltr">{selectedAudio.format}</bdi>
                </span>
                <span>
                  {t.upload.fileMetaSize}: {formatBytes(selectedAudio.sizeBytes, uiLanguage)}
                </span>
                {selectedAudio.durationSeconds !== null && (
                  <span>
                    {t.upload.fileMetaDuration}:{' '}
                    <bdi dir="ltr">{formatDurationClock(selectedAudio.durationSeconds)}</bdi>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="selected-file-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              {t.upload.replaceBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost-danger btn-sm"
              disabled={disabled}
              onClick={onRemoveFile}
            >
              {t.upload.removeBtn}
            </button>
          </div>
        </div>
      )}

      {validationError && (
        <p className="inline-validation-error" role="alert">
          {validationError}
        </p>
      )}
    </div>
  );
}
