import { useEffect, useRef, useState } from 'react'
import { useLock } from '../lib/state/lockContext'
import { isPdfAttachment } from '../lib/supabase/attachments'
// #region agent log
import { debugLog } from '../lib/debugLog'
// #endregion

interface CameraCaptureProps {
  onFileSelected: (file: File) => void
}

export function CameraCapture({ onFileSelected }: CameraCaptureProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pdfName, setPdfName] = useState<string | null>(null)
  const { suspendLock, resumeLock } = useLock()
  // #region agent log
  const openedAtRef = useRef<number | null>(null)

  // Browsers fire `cancel` on a file input when the picker is dismissed without a
  // selection, which distinguishes "picker never opened" from "user backed out".
  useEffect(() => {
    const inputs = [cameraInputRef.current, galleryInputRef.current, pdfInputRef.current]
    const onCancel = () =>
      debugLog(
        'CameraCapture.tsx:cancel',
        'file picker dismissed without a file',
        { msSincePickerOpened: openedAtRef.current ? Date.now() - openedAtRef.current : null },
        'J',
      )
    inputs.forEach((el) => el?.addEventListener('cancel', onCancel))
    return () => inputs.forEach((el) => el?.removeEventListener('cancel', onCancel))
  }, [])
  // #endregion

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    try {
      const file = e.target.files?.[0]
      // #region agent log
      debugLog(
        'CameraCapture.tsx:handleChange',
        'input change fired',
        {
          hasFile: !!file,
          fileType: file?.type ?? null,
          fileSizeMB: file ? +(file.size / 1048576).toFixed(2) : null,
          msSincePickerOpened: openedAtRef.current ? Date.now() - openedAtRef.current : null,
        },
        'C',
      )
      // #endregion
      if (!file) return
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      if (isPdfAttachment(file.type, file.name)) {
        setPreviewUrl(null)
        setPdfName(file.name)
      } else {
        setPdfName(null)
        setPreviewUrl(URL.createObjectURL(file))
      }
      onFileSelected(file)
      e.target.value = ''
    } finally {
      resumeLock()
    }
  }

  function openInput(ref: React.RefObject<HTMLInputElement | null>) {
    // #region agent log
    openedAtRef.current = Date.now()
    const el = ref.current
    const style = el ? window.getComputedStyle(el) : null
    debugLog(
      'CameraCapture.tsx:openInput',
      'about to click hidden file input',
      {
        whichInput: ref === pdfInputRef ? 'pdf' : ref === galleryInputRef ? 'gallery' : 'camera',
        inputExists: !!el,
        isConnected: el?.isConnected ?? null,
        display: style?.display ?? null,
        visibility: style?.visibility ?? null,
        capture: el?.getAttribute('capture'),
        accept: el?.getAttribute('accept'),
      },
      'I',
    )
    // #endregion
    suspendLock()
    ref.current?.click()
    // #region agent log
    debugLog('CameraCapture.tsx:openInput', 'click() returned', { msToClick: Date.now() - openedAtRef.current }, 'I')
    // #endregion
    window.addEventListener('focus', () => resumeLock(), { once: true })
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {previewUrl && (
        <img
          src={previewUrl}
          alt="תצוגה מקדימה"
          className="max-h-40 rounded-lg border border-slate-700"
          // #region agent log
          onLoad={(e) =>
            debugLog(
              'CameraCapture.tsx:previewImg',
              'preview image decoded',
              {
                naturalWidth: e.currentTarget.naturalWidth,
                naturalHeight: e.currentTarget.naturalHeight,
                megapixels: +((e.currentTarget.naturalWidth * e.currentTarget.naturalHeight) / 1e6).toFixed(1),
                msSincePickerOpened: openedAtRef.current ? Date.now() - openedAtRef.current : null,
              },
              'C',
            )
          }
          onError={() => debugLog('CameraCapture.tsx:previewImg', 'preview image FAILED to decode', {}, 'C')}
          // #endregion
        />
      )}
      {pdfName && (
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 max-w-full">
          <span>📄</span>
          <span className="text-xs text-slate-300 truncate">{pdfName}</span>
        </div>
      )}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        // Mobile browsers ignore programmatic clicks on a display:none file input,
        // so these stay rendered but visually hidden.
        className="sr-only"
        tabIndex={-1}
        onChange={handleChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={handleChange}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={handleChange}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => openInput(cameraInputRef)}
          className="px-4 py-2 rounded-full bg-slate-800 text-sm text-slate-100"
        >
          {previewUrl ? 'צילום נוסף' : 'צילום מסמך'}
        </button>
        <button
          type="button"
          onClick={() => openInput(galleryInputRef)}
          className="px-4 py-2 rounded-full bg-slate-800 text-sm text-slate-100"
        >
          בחירת תמונה קיימת
        </button>
        <button
          type="button"
          onClick={() => openInput(pdfInputRef)}
          className="px-4 py-2 rounded-full bg-slate-800 text-sm text-slate-100"
        >
          בחירת קובץ PDF
        </button>
      </div>
    </div>
  )
}
