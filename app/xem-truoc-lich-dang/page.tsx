import { MarketingCalendarView } from '@/components/admin/marketing-calendar/marketing-calendar-view'
import { articleKind, buildMonthGrid, type CalendarEvent } from '@/lib/marketing/calendar'

export const dynamic = 'force-dynamic'

// TEMPORARY preview with fake data for PR screenshots. Not committed.
export default function Preview() {
  const now = new Date('2026-12-20T07:00:00Z')
  const a = (id: string, at: string, title: string): CalendarEvent => ({ id, kind: articleKind(at, now), title, at, href: '#' })
  const s = (id: string, at: string, title: string, channel: string): CalendarEvent => ({ id, kind: 'social_shared', title, channel, at, href: '#' })
  const events = [
    a('1', '2026-12-02T02:00:00Z', 'Visa Hàn Quốc 5 năm: hồ sơ cần chuẩn bị'),
    a('2', '2026-12-05T03:30:00Z', 'Tour ghép Đài Loan Tết 2027'),
    a('3', '2026-12-09T01:00:00Z', 'Du xuân 2027 cho doanh nghiệp'),
    s('4', '2026-12-09T05:00:00Z', 'Du xuân 2027 cho doanh nghiệp', 'Facebook'),
    s('5', '2026-12-09T06:00:00Z', 'Du xuân 2027 cho doanh nghiệp', 'Zalo'),
    a('6', '2026-12-14T02:00:00Z', 'Khách sạn Cát Bà mùa đông'),
    a('7', '2026-12-17T02:00:00Z', 'Lễ hội hoa anh đào Nhật Bản 2027'),
    s('8', '2026-12-18T04:00:00Z', 'Tour ghép Đài Loan Tết 2027', 'Facebook'),
    a('9', '2026-12-20T02:00:00Z', 'Vé máy bay Tết từ Hải Phòng'),
    a('10', '2026-12-22T01:30:00Z', 'Đường bay mới Hải Phòng – Seoul'),
    a('11', '2026-12-24T02:00:00Z', 'Hà Giang mùa hoa tam giác mạch'),
    a('12', '2026-12-28T02:00:00Z', 'Team building đầu năm cho doanh nghiệp'),
  ]
  return (
    <div className="bg-background p-8">
      <MarketingCalendarView
        year={2026}
        month={12}
        weeks={buildMonthGrid(2026, 12, events, now)}
        events={events}
        webWaiting={[{ id: 'w', title: 'Kinh nghiệm xin visa Nhật cho người đi công tác', note: 'Đã duyệt, chưa đặt ngày đăng', href: '#', since: '' }]}
        socialWaiting={[
          { id: 'x', title: 'Vé máy bay Tết từ Hải Phòng', note: 'Facebook', href: '#', since: '' },
          { id: 'y', title: 'Vé máy bay Tết từ Hải Phòng', note: 'Zalo', href: '#', since: '' },
          { id: 'z', title: 'Khách sạn Cát Bà mùa đông', note: 'TikTok', href: '#', since: '' },
        ]}
        shareKitReady
        sees={{ articles: true, social: true }}
      />
    </div>
  )
}
