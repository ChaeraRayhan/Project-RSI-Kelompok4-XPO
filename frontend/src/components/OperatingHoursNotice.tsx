import { Icon } from './Icon'
import { Modal } from './Modal'
import { OUTSIDE_OPERATING_HOURS_MESSAGE } from '../lib/operatingHours'
import { SITE } from '../lib/site'

interface OperatingHoursNoticeProps {
  open: boolean
  onClose: () => void
}

/**
 * Pop-up sistem "di luar jam operasional" (pengganti alert bawaan browser,
 * yang menampilkan judul "localhost says").
 */
export function OperatingHoursNotice({ open, onClose }: OperatingHoursNoticeProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Di Luar Jam Operasional"
      title="Pemesanan Sedang Ditutup"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-label-lg text-on-primary transition-colors hover:bg-primary-container"
        >
          Mengerti
        </button>
      }
    >
      <div className="flex items-start gap-3 rounded-xl bg-error-container/40 p-4 text-error">
        <Icon name="schedule" className="mt-0.5 shrink-0 text-[22px]" />
        <p className="text-body-md">{OUTSIDE_OPERATING_HOURS_MESSAGE}.</p>
      </div>
      <dl className="flex flex-col gap-2 rounded-xl bg-surface-container-low p-4">
        {SITE.hours.map((hour) => (
          <div key={hour.day} className="flex items-center justify-between gap-4 text-body-md">
            <dt className="text-on-surface-variant">{hour.day}</dt>
            <dd className="font-semibold text-on-surface">{hour.time}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
