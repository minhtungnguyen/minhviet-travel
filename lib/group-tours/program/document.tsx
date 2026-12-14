import { Document, Image, Page, Path, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import type { ProgramModel } from '@/lib/group-tours/program/model'
import { formatVnd } from '@/lib/group-tours/derive'

/**
 * "Chương trình tour chi tiết" theo mẫu Minh Việt Travel (owner duyệt 14/12/2026):
 * bìa ảnh lớn + logo, ô thông số, khung vàng Quà tặng đặc biệt, bảng ngày đi và
 * giá, lịch trình từng ngày (Sáng/Trưa/Tối), bao gồm / không bao gồm, giấy tờ
 * cần chuẩn bị có ô đánh dấu, khối liên hệ có mã QR. Fonts: Be Vietnam Pro +
 * Plus Jakarta Sans (OFL, assets/fonts/program-pdf).
 */

export const C = {
  navy: '#071D3A',
  royal: '#1E4FA8',
  cyan: '#1EA8E9',
  gold: '#D4A55A',
  goldDeep: '#A87A2F',
  goldLight: '#F3E3BF',
  cream: '#FBF6EC',
  mist: '#EAF4FC',
  ink: '#1F2937',
  muted: '#6B7280',
  line: '#E5E7EB',
  green: '#0F9D6B',
  red: '#D64545',
  white: '#FFFFFF',
  softBlue: '#C9D6EA',
}

export type ProgramImages = { logo: string; cover?: string; side: string[]; qrZalo?: string; qrTour: string }

const ICON = {
  gift: 'M20 12v9H4v-9 M2 7h20v5H2z M12 22V7 M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  meal: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2 M7 2v20 M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
  bed: 'M2 4v16 M2 8h18a2 2 0 0 1 2 2v10 M2 17h20 M6 8v9',
  plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
  bus: 'M8 6v6 M15 6v6 M2 12h19.6 M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3 M7 18a2 2 0 1 0 0 .01 M9 18h5 M16 18a2 2 0 1 0 0 .01',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
  star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z',
  pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  check: 'M20 6 9 17l-5-5',
  x: 'M18 6 6 18 M6 6l12 12',
  doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
}

const H = { fontFamily: 'PJS', fontWeight: 800 as const, lineHeight: 1.2 }

const s = StyleSheet.create({
  page: { fontFamily: 'BVP', fontSize: 9.5, color: C.ink, paddingTop: 62, paddingBottom: 60, paddingHorizontal: 36, lineHeight: 1.45 },
  h2: { ...H, fontSize: 16, color: C.navy },
  eyebrow: { fontSize: 7.5, letterSpacing: 1.6, color: C.goldDeep, fontWeight: 700 },
})

function Ico({ d, color = C.royal, size = 12 }: { d: string; color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const WEEKDAY = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
const weekday = (iso: string) => WEEKDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()]

function Header({ m, img }: { m: ProgramModel; img: ProgramImages }) {
  return (
    <View fixed style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 46, paddingHorizontal: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Image src={img.logo} style={{ height: 26 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', maxWidth: 380 }}>
        <Text style={{ fontSize: 7.5, color: C.muted, marginRight: 8 }}>{m.name}</Text>
        {m.code && (
          <View style={{ backgroundColor: C.navy, borderRadius: 3, paddingHorizontal: 6, paddingVertical: 2 }}>
            <Text style={{ fontSize: 7, color: C.white, fontWeight: 700 }}>{m.code}</Text>
          </View>
        )}
      </View>
      <View style={{ position: 'absolute', left: 36, right: 36, bottom: 0, height: 2, flexDirection: 'row' }}>
        <View style={{ flex: 3, backgroundColor: C.royal }} />
        <View style={{ flex: 1, backgroundColor: C.gold }} />
      </View>
    </View>
  )
}

function Footer({ m }: { m: ProgramModel }) {
  return (
    <>
      <Text fixed style={{ position: 'absolute', bottom: 44, right: 36, fontSize: 7, color: C.muted }} render={({ pageNumber, totalPages }) => `Trang ${pageNumber}/${totalPages}`} />
      <View fixed style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 38, backgroundColor: C.navy, paddingHorizontal: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 7, color: C.softBlue, maxWidth: 330 }}>{m.site.address}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ico d={ICON.phone} color={C.gold} size={9} />
          <Text style={{ fontSize: 8.5, color: C.white, fontWeight: 700, marginLeft: 4, marginRight: 10 }}>{m.site.hotline}</Text>
          <Text style={{ fontSize: 7.5, color: C.softBlue }}>{m.site.website}</Text>
        </View>
      </View>
    </>
  )
}

function SectionTitle({ eyebrow, title, icon }: { eyebrow: string; title: string; icon?: string }) {
  return (
    <View style={{ marginBottom: 10 }} minPresenceAhead={90}>
      <Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
        {icon && (
          <View style={{ marginRight: 6 }}>
            <Ico d={icon} size={15} />
          </View>
        )}
        <Text style={s.h2}>{title}</Text>
      </View>
      <View style={{ width: 34, height: 3, backgroundColor: C.gold, borderRadius: 2, marginTop: 5 }} />
    </View>
  )
}

function Fact({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={{ width: '31.5%', backgroundColor: C.white, borderRadius: 8, padding: 8, marginBottom: 7, borderWidth: 1, borderColor: C.line, flexDirection: 'row' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', marginRight: 7 }}>
        <Ico d={icon} size={12} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 7, color: C.muted }}>{label}</Text>
        <Text style={{ fontSize: 8.8, fontWeight: 700, color: C.navy }}>{value}</Text>
      </View>
    </View>
  )
}

function MealDot({ on, label }: { on: boolean; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, backgroundColor: on ? '#FFF4DE' : '#F3F4F6', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1.5 }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? C.gold : C.white, borderWidth: on ? 0 : 0.8, borderColor: '#B0B5BD', marginRight: 3 }} />
      <Text style={{ fontSize: 7, fontWeight: 700, color: on ? C.goldDeep : '#9CA3AF' }}>{label}</Text>
    </View>
  )
}

function GiftBox({ m, compact }: { m: ProgramModel; compact?: boolean }) {
  return (
    <View wrap={false} style={{ borderRadius: 10, backgroundColor: C.cream, borderWidth: 1.2, borderColor: C.gold, padding: compact ? 10 : 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
          <Ico d={ICON.gift} color={C.white} size={14} />
        </View>
        <View>
          <Text style={{ ...H, fontSize: compact ? 11 : 13, color: C.goldDeep }}>{m.giftTexts.title}</Text>
          <Text style={{ fontSize: 7, color: C.muted }}>{m.giftTexts.note}</Text>
        </View>
      </View>
      {(compact ? m.gifts.slice(0, 3) : m.gifts).map((g, i) => (
        <View key={i} style={{ flexDirection: 'row', marginTop: 4 }}>
          <View style={{ backgroundColor: C.navy, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1.5, marginRight: 6, alignSelf: 'flex-start' }}>
            <Text style={{ fontSize: 6.5, color: C.gold, fontWeight: 700 }}>{g.kindLabel.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 9.5, fontWeight: 700, color: C.navy }}>
              {g.title}
              {!compact && g.day ? <Text style={{ fontSize: 8, color: C.royal, fontWeight: 600 }}>{`  ·  Ngày ${g.day}`}</Text> : null}
            </Text>
            {!compact && g.text && <Text style={{ fontSize: 8.5 }}>{g.text}</Text>}
          </View>
        </View>
      ))}
    </View>
  )
}

function Bullets({ items, icon, color }: { items: string[]; icon: string; color: string }) {
  return (
    <View>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', marginBottom: 4 }} wrap={false}>
          <View style={{ marginTop: 2, marginRight: 6 }}>
            <Ico d={icon} color={color} size={9} />
          </View>
          <Text style={{ flex: 1, fontSize: 8.8 }}>{t}</Text>
        </View>
      ))}
    </View>
  )
}

const FACT_ICON: Record<ProgramModel['facts'][number]['icon'], string> = {
  clock: ICON.clock,
  plane: ICON.plane,
  bus: ICON.bus,
  bed: ICON.bed,
  meal: ICON.meal,
  pin: ICON.pin,
  users: ICON.users,
}

function Cover({ m, img }: { m: ProgramModel; img: ProgramImages }) {
  const dates = m.departures.filter((d) => !d.full).slice(0, 6)
  const HERO = 470
  return (
    <Page size="A4" style={{ fontFamily: 'BVP', backgroundColor: C.white }}>
      <View style={{ height: HERO, position: 'relative', backgroundColor: C.royal }}>
        {img.cover && <Image src={img.cover} style={{ width: '100%', height: HERO, objectFit: 'cover' }} />}
        <Svg width={595} height={HERO} style={{ position: 'absolute', top: 0, left: 0 }}>
          <Rect x={0} y={HERO - 220} width={595} height={220} fill={C.navy} opacity={0.55} />
          <Rect x={0} y={HERO - 110} width={595} height={110} fill={C.navy} opacity={0.5} />
        </Svg>
        <View style={{ position: 'absolute', top: 26, left: 32, backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Image src={img.logo} style={{ height: 40 }} />
        </View>
        <View style={{ position: 'absolute', top: 34, right: 32, backgroundColor: C.gold, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}>
          <Text style={{ fontSize: 8, fontWeight: 700, color: C.navy, letterSpacing: 1.2 }}>{m.texts.marketLabel}</Text>
        </View>
        <View style={{ position: 'absolute', left: 32, right: 32, bottom: 22 }}>
          <Text style={{ fontSize: 8.5, letterSpacing: 2, color: C.gold, fontWeight: 700 }}>{m.texts.coverEyebrow}</Text>
          <Text style={{ ...H, fontSize: m.name.length > 48 ? 22 : 28, color: C.white, marginTop: 4 }}>{m.name}</Text>
          {m.route && <Text style={{ fontSize: 9.5, color: '#DCE6F5', marginTop: 6 }}>{m.route}</Text>}
        </View>
      </View>
      <View style={{ height: 4, flexDirection: 'row' }}>
        <View style={{ flex: 3, backgroundColor: C.cyan }} />
        <View style={{ flex: 1, backgroundColor: C.gold }} />
      </View>
      <View style={{ paddingHorizontal: 32, paddingTop: 16, paddingBottom: 14, flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {m.facts.map((f) => (
            <Fact key={f.label} icon={FACT_ICON[f.icon]} label={f.label} value={f.value} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          {m.gifts.length > 0 ? (
            <View style={{ flex: 1.25, marginRight: 12 }}>
              <GiftBox m={m} compact />
            </View>
          ) : (
            <View style={{ flex: 1.25, marginRight: 12, borderRadius: 10, backgroundColor: C.mist, padding: 12 }}>
              <Text style={{ fontSize: 9, color: C.navy }}>{m.summary}</Text>
            </View>
          )}
          <View style={{ flex: 1, borderRadius: 10, backgroundColor: C.royal, padding: 12 }}>
            {m.priceFrom ? (
              <>
                <Text style={{ fontSize: 7.5, color: C.softBlue }}>Giá trọn gói từ</Text>
                <Text style={{ ...H, fontSize: 21, color: C.white }}>{formatVnd(m.priceFrom)}</Text>
                <Text style={{ fontSize: 7.5, color: C.softBlue, marginBottom: 6 }}>/ khách người lớn</Text>
              </>
            ) : (
              <Text style={{ ...H, fontSize: 15, color: C.white, marginBottom: 6 }}>Liên hệ báo giá</Text>
            )}
            <Text style={{ fontSize: 7.5, color: C.gold, fontWeight: 700 }}>KHỞI HÀNH</Text>
            <Text style={{ fontSize: 8.5, color: C.white, fontWeight: 600 }}>
              {m.recurrence ? m.recurrence.label : dates.length ? dates.map((d) => dmy(d.date).slice(0, 5)).join(' · ') : 'Liên hệ để nhận lịch mới'}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 'auto', paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
          {img.qrZalo && <Image src={img.qrZalo} style={{ width: 52, height: 52, marginRight: 8 }} />}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 8, fontWeight: 700, color: C.navy }}>{img.qrZalo ? m.texts.zaloCaption : m.site.legalName}</Text>
            {img.qrZalo && <Text style={{ fontSize: 7.5, color: C.muted }}>{m.site.legalName}</Text>}
            <Text style={{ fontSize: 7.5, color: C.muted }}>{m.site.address}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 7, color: C.muted }}>Hotline</Text>
            <Text style={{ ...H, fontSize: 15, color: C.royal }}>{m.site.hotline}</Text>
            <Text style={{ fontSize: 7.5, color: C.goldDeep }}>{m.site.website}</Text>
          </View>
        </View>
      </View>
    </Page>
  )
}

function PriceTable({ m }: { m: ProgramModel }) {
  if (m.departures.length === 0 && m.priceOptions.length === 0 && !m.recurrence) {
    return <Text style={{ fontSize: 9 }}>Lịch khởi hành mới đang cập nhật. Gọi hotline {m.site.hotline} để nhận lịch và giá.</Text>
  }
  return (
    <View>
      {m.recurrence && (
        <View style={{ backgroundColor: '#EEF8F3', borderRadius: 8, padding: 8, marginBottom: 6 }}>
          <Text style={{ fontSize: 9, fontWeight: 700, color: C.green }}>{m.recurrence.label}</Text>
          {m.recurrence.priceAdult ? <Text style={{ fontSize: 8.5 }}>Giá người lớn {formatVnd(m.recurrence.priceAdult)}</Text> : null}
          {m.recurrence.note ? <Text style={{ fontSize: 7.5, color: C.muted }}>{m.recurrence.note}</Text> : null}
        </View>
      )}
      {m.departures.length > 0 && (
        <View style={{ borderRadius: 8, borderWidth: 1, borderColor: C.line }}>
          <View style={{ flexDirection: 'row', backgroundColor: C.navy, paddingVertical: 5, paddingHorizontal: 8, borderTopLeftRadius: 7, borderTopRightRadius: 7 }}>
            <Text style={{ flex: 1.3, fontSize: 7.5, color: C.white, fontWeight: 700 }}>Ngày đi – về</Text>
            <Text style={{ flex: 1, fontSize: 7.5, color: C.white, fontWeight: 700, textAlign: 'right' }}>Người lớn</Text>
            <Text style={{ flex: 1, fontSize: 7.5, color: C.white, fontWeight: 700, textAlign: 'right' }}>Trẻ em</Text>
          </View>
          {m.departures.map((d, i) => (
            <View key={d.date} wrap={false} style={{ flexDirection: 'row', paddingVertical: 4.5, paddingHorizontal: 8, backgroundColor: i % 2 ? C.mist : C.white }}>
              <View style={{ flex: 1.3 }}>
                <Text style={{ fontSize: 8.5, fontWeight: 700, color: d.full ? C.muted : C.navy }}>
                  {weekday(d.date)}, {dmy(d.date)}
                  {d.full ? ' (hết chỗ)' : ''}
                </Text>
                {(d.returnDate || d.note) && (
                  <Text style={{ fontSize: 6.8, color: C.muted }}>{[d.returnDate ? `về ${dmy(d.returnDate)}` : '', d.note ?? ''].filter(Boolean).join(' · ')}</Text>
                )}
              </View>
              <Text style={{ flex: 1, fontSize: 8.5, fontWeight: 700, color: C.royal, textAlign: 'right' }}>{d.priceAdult ? formatVnd(d.priceAdult) : 'Liên hệ'}</Text>
              <Text style={{ flex: 1, fontSize: 8.5, textAlign: 'right' }}>{d.priceChild ? formatVnd(d.priceChild) : '—'}</Text>
            </View>
          ))}
        </View>
      )}
      {m.moreDepartures > 0 && <Text style={{ fontSize: 7.5, color: C.muted, marginTop: 3 }}>Và {m.moreDepartures} ngày khởi hành khác, xem trên website.</Text>}
      {m.priceOptions.length > 0 && (
        <View style={{ marginTop: 6 }}>
          {m.priceOptions.map((o) => (
            <View key={o.label} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: C.line }}>
              <Text style={{ fontSize: 8.5, flex: 1 }}>{o.label}</Text>
              <Text style={{ fontSize: 8.5, fontWeight: 700, color: C.royal }}>{o.priceAdult ? formatVnd(o.priceAdult) : 'Liên hệ'}</Text>
            </View>
          ))}
        </View>
      )}
      {m.priceNotes.map((n) => (
        <Text key={n} style={{ fontSize: 7.5, color: C.muted, marginTop: 4 }}>
          {n}
        </Text>
      ))}
    </View>
  )
}

function Body({ m, img }: { m: ProgramModel; img: ProgramImages }) {
  const hasTransport = m.transportLegs.length > 0 || Boolean(m.transportNote) || Boolean(m.hotelNote)
  return (
    <Page size="A4" style={s.page}>
      <Header m={m} img={img} />
      <Footer m={m} />

      {m.highlights.length > 0 && (
        <View style={{ marginBottom: 14 }}>
          <SectionTitle eyebrow="Vì sao nên chọn" title="Điểm nhấn hành trình" icon={ICON.star} />
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, marginRight: img.side.length ? 14 : 0 }}>
              {m.highlights.map((h, i) => (
                <View key={i} style={{ flexDirection: 'row', marginBottom: 5 }}>
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: C.goldLight, alignItems: 'center', justifyContent: 'center', marginRight: 7 }}>
                    <Text style={{ fontSize: 7.5, fontWeight: 700, color: C.goldDeep }}>{i + 1}</Text>
                  </View>
                  <Text style={{ flex: 1, fontSize: 9 }}>{h}</Text>
                </View>
              ))}
            </View>
            {img.side.length > 0 && (
              <View style={{ width: 200 }}>
                {img.side.map((src, i) => (
                  <Image key={i} src={src} style={{ width: 200, height: 100, objectFit: 'cover', borderRadius: 8, marginBottom: 6 }} />
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row' }}>
        {hasTransport && (
          <View style={{ flex: 1, marginRight: 12 }}>
            <SectionTitle eyebrow="Di chuyển và lưu trú" title={m.transportLegs.length ? 'Chuyến đi dự kiến' : 'Di chuyển, khách sạn'} icon={ICON.plane} />
            {m.transportLegs.map((l, i) => (
              <View key={i} wrap={false} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.mist, borderRadius: 8, padding: 8, marginBottom: 6 }}>
                {l.code && (
                  <View style={{ backgroundColor: C.royal, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, marginRight: 8 }}>
                    <Text style={{ fontSize: 8, color: C.white, fontWeight: 700 }}>{l.code}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 8.5, fontWeight: 700, color: C.navy }}>{[l.from, l.to].filter(Boolean).join('  –  ')}</Text>
                  {(l.note || l.time) && <Text style={{ fontSize: 7.5, color: C.muted }}>{[l.note, l.time].filter(Boolean).join(' · ')}</Text>}
                </View>
              </View>
            ))}
            {m.transportNote && <Text style={{ fontSize: 7.8, color: C.muted, marginBottom: 3 }}>{m.transportNote}</Text>}
            {m.hotelNote && <Text style={{ fontSize: 7.8, color: C.muted }}>{m.hotelNote}</Text>}
          </View>
        )}
        <View style={{ flex: 1.1 }}>
          <SectionTitle eyebrow="Lịch khởi hành" title="Ngày đi và giá" icon={ICON.clock} />
          <PriceTable m={m} />
        </View>
      </View>

      {m.gifts.length > 0 && (
        <View style={{ marginTop: 16 }}>
          <GiftBox m={m} />
        </View>
      )}

      {m.itinerary.length > 0 && (
        <View break>
          <SectionTitle eyebrow="Ngày theo ngày" title="Lịch trình chi tiết" icon={ICON.pin} />
        </View>
      )}
      {m.itinerary.map((d, i) => (
        <View key={`${d.day}-${i}`} style={{ flexDirection: 'row', marginBottom: 2 }} wrap={d.lines.length > 14}>
          <View style={{ width: 46, alignItems: 'center' }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.royal, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: C.goldLight }}>
              <Text style={{ fontSize: 6, color: C.softBlue, fontWeight: 700, marginBottom: -2 }}>NGÀY</Text>
              <Text style={{ ...H, fontSize: 15, color: C.white }}>{d.day}</Text>
            </View>
            {i < m.itinerary.length - 1 && <View style={{ width: 2, flexGrow: 1, backgroundColor: C.goldLight, marginTop: 2 }} />}
          </View>
          <View style={{ flex: 1, marginLeft: 8, paddingBottom: 12 }}>
            <Text style={{ ...H, fontSize: 11.5, color: C.navy, marginTop: 2 }}>{d.title}</Text>
            {(d.meals.raw || d.gift) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3, marginBottom: 5 }}>
                {d.meals.raw && (
                  <>
                    <Ico d={ICON.meal} color={C.goldDeep} size={9} />
                    <View style={{ width: 4 }} />
                    {d.meals.planeOnly ? (
                      <Text style={{ fontSize: 7, color: C.muted }}>{d.meals.raw}</Text>
                    ) : (
                      <>
                        <MealDot on={d.meals.breakfast} label="Sáng" />
                        <MealDot on={d.meals.lunch} label="Trưa" />
                        <MealDot on={d.meals.dinner} label="Tối" />
                      </>
                    )}
                  </>
                )}
                {d.gift && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.gold, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5, marginLeft: 4 }}>
                    <Ico d={ICON.gift} color={C.white} size={8} />
                    <Text style={{ fontSize: 7, color: C.white, fontWeight: 700, marginLeft: 3 }}>{m.giftTexts.dayBadge}</Text>
                  </View>
                )}
              </View>
            )}
            {d.lines.map((line, k) =>
              line.bullet ? (
                <View key={k} style={{ flexDirection: 'row', marginLeft: 4, marginBottom: 1.5 }}>
                  <Text style={{ color: C.gold, marginRight: 5 }}>•</Text>
                  <Text style={{ flex: 1, fontSize: 9 }}>{line.text}</Text>
                </View>
              ) : (
                <Text key={k} style={{ fontSize: 9, marginBottom: 2 }}>
                  {line.text}
                </Text>
              ),
            )}
            {d.overnight && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                <Ico d={ICON.bed} size={9} />
                <Text style={{ fontSize: 8, color: C.royal, marginLeft: 4, fontWeight: 600 }}>Nghỉ đêm: {d.overnight}</Text>
              </View>
            )}
          </View>
        </View>
      ))}

      {(m.includes.length > 0 || m.excludes.length > 0) && (
        <View style={{ flexDirection: 'row', marginTop: 8 }} wrap={false}>
          <View style={{ flex: 1, marginRight: 12, backgroundColor: '#EEF8F3', borderRadius: 10, padding: 12 }}>
            <Text style={{ ...H, fontSize: 12, color: C.green, marginBottom: 6 }}>Giá tour bao gồm</Text>
            <Bullets items={m.includes} icon={ICON.check} color={C.green} />
          </View>
          <View style={{ flex: 1, backgroundColor: '#FDF1F1', borderRadius: 10, padding: 12 }}>
            <Text style={{ ...H, fontSize: 12, color: C.red, marginBottom: 6 }}>Không bao gồm</Text>
            <Bullets items={m.excludes} icon={ICON.x} color={C.red} />
          </View>
        </View>
      )}

      {m.childLines.length > 0 && (
        <View style={{ marginTop: 16 }} wrap={m.childLines.length > 10}>
          <SectionTitle eyebrow="Trẻ em" title="Giá và quy định trẻ em" icon={ICON.users} />
          <Bullets items={m.childLines} icon={ICON.check} color={C.royal} />
        </View>
      )}

      {m.docs.length > 0 && (
        <View style={{ marginTop: 14, backgroundColor: C.mist, borderRadius: 10, padding: 14, borderLeftWidth: 4, borderLeftColor: C.royal }} wrap={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Ico d={ICON.doc} size={15} />
            <Text style={{ ...H, fontSize: 13, color: C.navy, marginLeft: 6 }}>{m.texts.docsTitle}</Text>
          </View>
          {m.docs.map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', marginBottom: 5 }}>
              <View style={{ width: 11, height: 11, borderWidth: 1.2, borderColor: C.royal, borderRadius: 2, marginRight: 7, marginTop: 1, backgroundColor: C.white }} />
              <Text style={{ flex: 1, fontSize: 9 }}>{t}</Text>
            </View>
          ))}
          <Text style={{ fontSize: 7.5, color: C.muted, marginTop: 2 }}>{m.texts.docsNote}</Text>
        </View>
      )}

      {(m.shopping.length > 0 || m.tips.length > 0) && (
        <View style={{ marginTop: 14 }} wrap={false}>
          <SectionTitle eyebrow="Chi phí ngoài giá" title="Mua sắm và tiền tip" icon={ICON.doc} />
          <Bullets items={[...m.shopping, ...m.tips]} icon={ICON.check} color={C.goldDeep} />
        </View>
      )}

      {m.notes.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <SectionTitle eyebrow="Cần biết trước khi đi" title="Lưu ý" icon={ICON.doc} />
          <Bullets items={m.notes} icon={ICON.check} color={C.goldDeep} />
        </View>
      )}
      {m.cancellation.length > 0 && (
        <View style={{ marginTop: 10 }} wrap={false}>
          <SectionTitle eyebrow="Điều kiện" title="Hủy, đổi tour" icon={ICON.doc} />
          <Bullets items={m.cancellation} icon={ICON.check} color={C.muted} />
        </View>
      )}

      <View wrap={false} style={{ marginTop: 16, borderRadius: 12, backgroundColor: C.navy, padding: 16, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 7.5, color: C.gold, letterSpacing: 1.5, fontWeight: 700 }}>{m.texts.closingEyebrow}</Text>
          <Text style={{ ...H, fontSize: 16, color: C.white, marginTop: 2 }}>{m.texts.closingTitle}</Text>
          <Text style={{ fontSize: 8, color: C.softBlue, marginTop: 4 }}>{m.site.legalName}</Text>
          <Text style={{ fontSize: 8, color: C.softBlue }}>{m.site.address}</Text>
          <Text style={{ fontSize: 8, color: C.softBlue }}>{[m.site.email, m.site.website].filter(Boolean).join(' · ')}</Text>
          <Text style={{ ...H, fontSize: 18, color: C.gold, marginTop: 6 }}>Hotline {m.site.hotline}</Text>
        </View>
        {img.qrZalo && (
          <View style={{ alignItems: 'center', marginLeft: 10 }}>
            <View style={{ backgroundColor: C.white, borderRadius: 8, padding: 4 }}>
              <Image src={img.qrZalo} style={{ width: 64, height: 64 }} />
            </View>
            <Text style={{ fontSize: 7, color: C.white, marginTop: 3 }}>Zalo</Text>
          </View>
        )}
        <View style={{ alignItems: 'center', marginLeft: 10 }}>
          <View style={{ backgroundColor: C.white, borderRadius: 8, padding: 4 }}>
            <Image src={img.qrTour} style={{ width: 64, height: 64 }} />
          </View>
          <Text style={{ fontSize: 7, color: C.white, marginTop: 3 }}>{m.texts.tourQrCaption}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 7, color: C.muted, marginTop: 8, textAlign: 'center' }}>
        {m.texts.disclaimer} Bản in ngày {dmy(m.printedOn)}.
      </Text>
    </Page>
  )
}

export function ProgramDocument({ m, img }: { m: ProgramModel; img: ProgramImages }) {
  return (
    <Document title={`Chương trình tour ${m.name}`} author={m.site.legalName} creator={m.site.legalName} producer={m.site.website}>
      <Cover m={m} img={img} />
      <Body m={m} img={img} />
    </Document>
  )
}
