/* eslint-disable jsx-a11y/alt-text -- @react-pdf Image has no alt prop */
import React from 'react'
import { Document, Image, Page, Path, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import type { ProgramModel } from '@/lib/group-tours/program/model'
import { formatVnd } from '@/lib/group-tours/derive'

export type ProgramImages = { logo: string; cover?: string; side: string[]; qrZalo?: string; qrTour: string }

/** Mẫu B (đã chọn 20/12): phong cách "hồ sơ chương trình" theo file Word Bạch Đằng Giang (màu + bố cục), dữ liệu như mẫu A. */
/** Màu theo logo (tour ghép quốc tế). */
const BRAND = {
  indigo: '#182987',
  deep: '#0B3C78',
  gold: '#B8860B',
  goldSoft: '#C89B3C',
  pale: '#F4F8FB',
  cream: '#FDF9F0',
  gray: '#4B5563',
  line: '#D9E2EC',
  white: '#FFFFFF',
  navy: '#0B2545',
  royal: '#1E3FA8',
  royalSoft: '#3552C4',
  goldPale: '#FBF1D6',
  softBlue: '#C9D6EA',
  mist: '#EAF4FC',
  goldLight: '#E8C772',
  green: '#0F7B53',
  red: '#B42318',
}
type Theme = typeof BRAND
/** Xanh ngọc biển (tour ghép trong nước): trong trẻo, nhấn san hô ấm; giá đỏ, khung bao gồm xanh/đỏ. */
const GREEN: Theme = {
  indigo: '#0A5C66',
  deep: '#0E7C86',
  gold: '#C2501F',
  goldSoft: '#E88A5F',
  pale: '#EEF9FA',
  cream: '#FFF8EA',
  gray: '#4B5563',
  line: '#CFE3E5',
  white: '#FFFFFF',
  navy: '#0A5C66',
  royal: '#0E7C86',
  royalSoft: '#2FA3AE',
  goldPale: '#FDE9E1',
  softBlue: '#CFEDEF',
  mist: '#EEF9FA',
  goldLight: '#FFD7A8',
  green: '#1B7F4B',
  red: '#B42318',
}
const themeFor = (market: ProgramModel['market']): Theme => (market === 'DOMESTIC' ? GREEN : BRAND)
const H = { fontFamily: 'PJS', fontWeight: 800 as const, lineHeight: 1.2 }
const makeStyles = (C: Theme) =>
  StyleSheet.create({
    page: { fontFamily: 'BVP', fontSize: 9.6, color: '#1F2937', paddingTop: 40, paddingBottom: 58, paddingHorizontal: 42 },
    h: { ...H, fontSize: 12.5, color: C.indigo, marginTop: 14, marginBottom: 6 },
  })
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
const SERVICE_ICONS = [
  'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20 M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z',
  ICON.plane,
  ICON.bed,
  ICON.users,
  'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z M13 5v2 M13 17v2 M13 11v2',
  ICON.doc,
  ICON.bus,
]

function Ico({ C, d, color, size = 12 }: { C: Theme; d: string; color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color ?? C.indigo} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const GIFT = 'M20 12v9H4v-9 M2 7h20v5H2z M12 22V7 M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z'

function Dot({ C, color }: { C: Theme; color?: string }) {
  return <View style={{ width: 4.5, height: 4.5, borderRadius: 3, backgroundColor: color ?? C.gold, marginTop: 5, marginRight: 7 }} />
}
function Item({ C, lead, text, color }: { C: Theme; lead?: string; text: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 3.5 }} wrap={false}>
      <Dot C={C} color={color} />
      <Text style={{ flex: 1 }}>
        {lead ? <Text style={{ fontWeight: 700, color: C.indigo }}>{lead} </Text> : null}
        {text}
      </Text>
    </View>
  )
}

/** Tiêu đề mục: biểu tượng tròn. */
function Sec({ C, t, icon, minAhead = 70 }: { C: Theme; t: string; icon: string; minAhead?: number }) {
  return (
    <View minPresenceAhead={minAhead} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 8 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.goldPale, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.goldSoft, marginRight: 8 }}>
        <Ico C={C} d={icon} color={C.indigo} size={12} />
      </View>
      <Text style={{ ...H, fontSize: 13, color: C.indigo }}>{t.toUpperCase()}</Text>
      <View style={{ flex: 1, height: 1.5, backgroundColor: C.goldSoft, marginLeft: 8 }} />
    </View>
  )
}

/** Bảng điểm đón: nơi đón, chỗ đón, giờ, giá. */
const PICKUP_COLS = [1, 2.2, 1.25, 1.25]

export function ProgramDocument({ m, img }: { m: ProgramModel; img: ProgramImages }) {
  const C = themeFor(m.market)
  const s = makeStyles(C)
  const info = m.facts.map((f) => [f.label, f.value] as const)
  return (
    <Document title={`Chương trình tour ${m.name}`} author={m.site.legalName} creator={m.site.legalName} producer={m.site.website}>
      <Page size="A4" style={s.page}>
        {/* Footer sáng: nền kem, viền vàng, chữ chàm */}
        <View fixed style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 36, backgroundColor: C.cream, borderTopWidth: 2, borderTopColor: C.goldSoft, paddingHorizontal: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ico C={C} d={ICON.phone} color={C.gold} size={10} />
            <Text style={{ fontSize: 9.4, color: C.indigo, fontWeight: 700, marginLeft: 4 }}>{m.site.hotline}</Text>
            <Text style={{ fontSize: 8, color: C.gray, marginLeft: 12 }}>{m.site.website}</Text>
          </View>
        </View>

        {/* Không đặt lineHeight ở Page hay View bọc ngoài: làm mất số trang (render-prop) và đổi dàn trang đã duyệt */}
        <View>
        {/* Letterhead */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: 10, borderBottomWidth: 1.5, borderBottomColor: C.goldSoft }}>
          <Image src={img.logo} style={{ width: 150 }} />
          <View style={{ flex: 1, alignItems: 'center', marginLeft: 14 }}>
            <Text style={{ ...H, fontSize: 10.5, color: C.indigo, textAlign: 'center' }}>{m.site.legalName.toUpperCase()}</Text>
            <Text style={{ fontSize: 8, color: C.gray, textAlign: 'center', marginTop: 2 }}>Trụ sở: {m.site.address}</Text>
            <Text style={{ fontSize: 8, textAlign: 'center' }}>
              <Text style={{ fontWeight: 700, color: C.indigo }}>Website: </Text>{m.site.website}  |  <Text style={{ fontWeight: 700, color: C.indigo }}>Hotline: </Text><Text style={{ fontWeight: 700, color: C.gold }}>{m.site.hotline}</Text>
            </Text>
          </View>
        </View>

        {/* Title box */}
        <View style={{ marginTop: 14, borderWidth: 1.2, borderColor: C.goldSoft, backgroundColor: C.pale, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' }}>
          <Text style={{ fontSize: 8.5, fontWeight: 700, color: C.gold, letterSpacing: 0.6 }}>{m.texts.coverEyebrow} · {m.texts.marketLabel}</Text>
          {m.code && (
            <View style={{ backgroundColor: C.indigo, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 2, marginTop: 5 }}>
              <Text style={{ fontSize: 8.6, color: C.goldLight, fontWeight: 700, letterSpacing: 0.5 }}>
                MÃ TOUR: {m.code}
              </Text>
            </View>
          )}
          <Text style={{ ...H, fontSize: 18, color: C.indigo, textAlign: 'center', marginTop: 4 }}>{m.name.toUpperCase()}</Text>
          {m.route && <Text style={{ fontSize: 9, fontWeight: 600, color: C.deep, textAlign: 'center', marginTop: 3 }}>({m.route})</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 7 }}>
            {info.map(([k, v], i) => (
              <Text key={k} style={{ fontSize: 8.4, marginHorizontal: 3, marginBottom: 2 }}>
                <Text style={{ fontWeight: 700, color: C.indigo }}>{k}: </Text>
                {v}
                {i < info.length - 1 ? <Text style={{ color: C.goldSoft }}>   |</Text> : null}
              </Text>
            ))}
          </View>
        </View>

        {/* Photo strip */}
        {img.cover && (
          <View style={{ flexDirection: 'row', marginTop: 10, height: 120 }}>
            <Image src={img.cover} style={{ flex: 2, height: 120, objectFit: 'cover', marginRight: img.side.length ? 5 : 0 }} />
            {img.side.map((src, i) => (
              <Image key={i} src={src} style={{ flex: 1, height: 120, objectFit: 'cover', marginLeft: i ? 5 : 0 }} />
            ))}
          </View>
        )}

        {/* Giá hero: nền xanh đậm, vòng tròn trang trí, giá lớn (học từ bìa mẫu A) */}
        <View wrap={false} style={{ marginTop: 10, borderRadius: 10, backgroundColor: C.royal, borderWidth: 2, borderColor: C.goldSoft, padding: 14, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
          <View style={{ position: 'absolute', right: -30, top: -40, width: 130, height: 130, borderRadius: 65, backgroundColor: C.royalSoft, opacity: 0.6 }} />
          <View style={{ position: 'absolute', right: 60, bottom: -50, width: 90, height: 90, borderRadius: 45, backgroundColor: C.goldSoft, opacity: 0.18 }} />
          <View style={{ flex: 1.2 }}>
            <Text style={{ fontSize: 8.4, color: C.goldLight, fontWeight: 700, letterSpacing: 1.4 }}>GIÁ TOUR TRỌN GÓI TỪ</Text>
            {m.priceFrom ? (
              <Text style={{ ...H, fontSize: 30, color: C.white, marginTop: 2 }}>{formatVnd(m.priceFrom)}</Text>
            ) : (
              <Text style={{ ...H, fontSize: 22, color: C.white, marginTop: 2 }}>Liên hệ báo giá</Text>
            )}
            {m.priceFrom ? <Text style={{ fontSize: 9, color: C.softBlue }}>/ khách người lớn</Text> : null}
          </View>
          <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: C.goldSoft, paddingLeft: 14 }}>
            <Text style={{ fontSize: 8.4, color: C.goldLight, fontWeight: 700, letterSpacing: 1.4 }}>KHỞI HÀNH</Text>
            <Text style={{ fontSize: 10, color: C.white, fontWeight: 700, marginTop: 3 }}>
              {m.recurrence ? m.recurrence.label : m.departures.length ? m.departures.slice(0, 4).map((d) => dmy(d.date).slice(0, 5)).join(' · ') : 'Liên hệ để nhận lịch mới'}
            </Text>
            <Text style={{ fontSize: 7.6, color: C.softBlue, marginTop: 3 }}>Giá và chỗ trống cập nhật tại website</Text>
          </View>
        </View>

        {/* Product summary */}
        <View style={{ marginTop: 10, backgroundColor: C.cream, borderWidth: 1, borderColor: '#EAD9B0', padding: 10 }}>
          <Text>
            <Text style={{ fontWeight: 700, color: C.gold }}>GIỚI THIỆU CHƯƠNG TRÌNH: </Text>
            {m.summary}
          </Text>
        </View>

        {/* Gifts */}
        {m.gifts.length > 0 && (
          <View wrap={false} style={{ marginTop: 10, borderWidth: 1.2, borderColor: C.gold, borderStyle: 'dashed', padding: 10, flexDirection: 'row' }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
              <Svg width={18} height={18} viewBox="0 0 24 24"><Path d={GIFT} stroke={C.white} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...H, fontSize: 11.5, color: C.gold }}>{m.giftTexts.title.toUpperCase()}</Text>
              <Text style={{ fontSize: 7.6, color: C.gray, marginBottom: 3 }}>{m.giftTexts.note}</Text>
              {m.gifts.map((g, i) => (
                <Item C={C} key={i} lead={`${g.kindLabel}${g.day ? ` (ngày ${g.day})` : ''}: ${g.title}.`} text={g.text ?? ''} />
              ))}
            </View>
          </View>
        )}

        {m.highlights.length > 0 && (
          <View wrap={false}>
            <Sec C={C} t="Điểm nhấn đặc sắc của hành trình" icon={ICON.star} />
            {m.highlights.map((h, i) => <Item C={C} key={i} text={h} />)}
          </View>
        )}

        {m.itinerary.length > 0 && <Sec C={C} t="Lịch trình chi tiết" icon={ICON.pin} minAhead={90} />}
        {m.itinerary.map((d) => {
          const meals = [d.meals.breakfast && 'Sáng', d.meals.lunch && 'Trưa', d.meals.dinner && 'Tối'].filter(Boolean).join(', ')
          return (
            <View key={d.day} style={{ marginBottom: 8 }}>
              <View wrap={false} minPresenceAhead={50} style={{ backgroundColor: C.indigo, paddingVertical: 5, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: C.white, fontWeight: 700, fontSize: 9.6 }}>
                  NGÀY {String(d.day).padStart(2, '0')}: {d.title.toUpperCase()}
                  {meals ? ` (${meals})` : d.meals.planeOnly ? ' (Ăn trên máy bay)' : ''}
                </Text>
                {d.gift && (
                  <View style={{ backgroundColor: C.gold, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1.5 }}>
                    <Text style={{ fontSize: 7, color: C.white, fontWeight: 700 }}>{m.giftTexts.dayBadge}</Text>
                  </View>
                )}
              </View>
              <View style={{ paddingTop: 5, paddingLeft: 2 }}>
                {d.lines.map((l, k) => <Item C={C} key={k} text={l.text} color={l.bullet ? C.goldSoft : C.gold} />)}
                {d.overnight && <Text style={{ fontSize: 8.6, color: C.deep, fontWeight: 600, marginLeft: 11 }}>Nghỉ đêm: {d.overnight}</Text>}
              </View>
            </View>
          )
        })}

        {/* Prices */}
        <View wrap={false}>
          <Sec C={C} t="Lịch khởi hành và giá tour" icon={ICON.clock} />
          {m.recurrence && <Item C={C} lead={`${m.recurrence.label}:`} text={`${m.recurrence.priceAdult ? `người lớn ${formatVnd(m.recurrence.priceAdult)}` : 'liên hệ báo giá'}${m.recurrence.note ? `. ${m.recurrence.note}` : ''}`} />}
          {m.departures.length > 0 && (
            <View style={{ borderWidth: 1, borderColor: C.line }}>
              <View style={{ flexDirection: 'row', backgroundColor: C.indigo }}>
                {['Ngày khởi hành', 'Ngày về', 'Người lớn', 'Trẻ em', 'Ghi chú'].map((t, i) => (
                  <Text key={t} style={{ flex: i === 4 ? 1.6 : 1, color: C.white, fontWeight: 700, fontSize: 8.2, padding: 6 }}>{t}</Text>
                ))}
              </View>
              {m.departures.map((d, i) => (
                <View key={d.date} style={{ flexDirection: 'row', backgroundColor: i % 2 ? C.pale : C.white, borderTopWidth: 0.5, borderTopColor: C.line }}>
                  <Text style={{ flex: 1, padding: 5, fontWeight: 700, color: C.indigo, fontSize: 9.6 }}>{dmy(d.date)}</Text>
                  <Text style={{ flex: 1, padding: 5, fontSize: 9.6 }}>{d.returnDate ? dmy(d.returnDate) : ''}</Text>
                  <Text style={{ flex: 1, padding: 5, fontFamily: 'PJS', fontWeight: 800, color: C.red, fontSize: 11, backgroundColor: C.cream }}>{d.priceAdult ? formatVnd(d.priceAdult) : 'Liên hệ'}</Text>
                  <Text style={{ flex: 1, padding: 5, fontSize: 9.6, fontWeight: 700, color: C.deep }}>{d.priceChild ? formatVnd(d.priceChild) : ''}</Text>
                  <Text style={{ flex: 1.6, padding: 5, fontSize: 7.6, color: C.gray }}>{d.full ? 'Hết chỗ' : d.note ?? ''}</Text>
                </View>
              ))}
            </View>
          )}
          {m.priceNotes.map((t) => <Text key={t} style={{ fontSize: 8, color: C.gray, marginTop: 3 }}>{t}</Text>)}
        </View>

        {/* Điểm đón */}
        {m.pickups.length > 0 && (
          <View wrap={m.pickups.length > 8}>
            <Sec C={C} t={m.pickupTexts.title} icon={ICON.pin} />
            <View style={{ borderWidth: 1, borderColor: C.line }}>
              <View style={{ flexDirection: 'row', backgroundColor: C.indigo }}>
                {[m.pickupTexts.cardLabel, m.pickupTexts.placeLabel, m.pickupTexts.timeLabel, m.pickupTexts.priceLabel].map((t, i) => (
                  <Text key={i} style={{ flex: PICKUP_COLS[i], color: C.white, fontWeight: 700, fontSize: 8.2, padding: 6 }}>{t}</Text>
                ))}
              </View>
              {m.pickups.map((p, i) => (
                <View key={i} wrap={false} style={{ flexDirection: 'row', backgroundColor: i % 2 ? C.pale : C.white, borderTopWidth: 0.5, borderTopColor: C.line }}>
                  <View style={{ flex: PICKUP_COLS[0], padding: 5 }}>
                    <Text style={{ fontWeight: 700, color: C.indigo, fontSize: 9.6 }}>{p.area}</Text>
                    {p.route && <Text style={{ fontSize: 7.6, color: C.gray }}>{p.route}</Text>}
                  </View>
                  <View style={{ flex: PICKUP_COLS[1], padding: 5 }}>
                    <Text style={{ fontSize: 8.8 }}>{p.place}</Text>
                    <Text style={{ fontSize: 7.6, color: C.gray }}>{[p.kind, p.note].filter(Boolean).join('. ')}</Text>
                  </View>
                  <Text style={{ flex: PICKUP_COLS[2], padding: 5, fontSize: 9, fontWeight: 700, color: C.deep }}>{p.time}</Text>
                  <Text style={{ flex: PICKUP_COLS[3], padding: 5, fontSize: 9, fontWeight: 700, color: C.deep }}>{p.price}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Includes table */}
        {(m.includes.length > 0 || m.excludes.length > 0) && (
          <View>
            <Sec C={C} t="Dịch vụ bao gồm và không bao gồm" icon={ICON.check} minAhead={90} />
            <View style={{ flexDirection: 'row' }} wrap={false}>
              <View style={{ flex: 1.2, marginRight: 10, backgroundColor: '#EEF8F3', borderRadius: 10, borderWidth: 1.2, borderColor: C.green, padding: 11 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 7 }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginRight: 7 }}><Ico C={C} d={ICON.check} color={C.white} size={11} /></View>
                  <Text style={{ ...H, fontSize: 12.5, color: C.green }}>Giá tour bao gồm</Text>
                </View>
                {m.includes.map((t, i) => <Item C={C} key={i} text={t} color={C.green} />)}
              </View>
              <View style={{ flex: 1, backgroundColor: '#FDF1F1', borderRadius: 10, borderWidth: 1.2, borderColor: C.red, padding: 11 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 7 }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', marginRight: 7 }}><Ico C={C} d={ICON.x} color={C.white} size={11} /></View>
                  <Text style={{ ...H, fontSize: 12.5, color: C.red }}>Không bao gồm</Text>
                </View>
                {m.excludes.map((t, i) => <Item C={C} key={i} text={t} color={C.red} />)}
              </View>
            </View>
          </View>
        )}

        {m.childLines.length > 0 && (
          <View wrap={false}>
            <Sec C={C} t="Quy định trẻ em" icon={ICON.users} />
            {m.childLines.map((t, i) => <Item C={C} key={i} text={t} />)}
          </View>
        )}

        {m.docs.length > 0 && (
          <View style={{ marginTop: 6, backgroundColor: C.pale, borderLeftWidth: 4, borderLeftColor: C.indigo, padding: 10 }}>
            <Sec C={C} t={m.texts.docsTitle} icon={ICON.doc} />
            {m.docs.map((t, i) => (
              <View key={i} style={{ flexDirection: 'row', marginBottom: 4 }}>
                <View style={{ width: 10, height: 10, borderWidth: 1.1, borderColor: C.indigo, marginRight: 7, marginTop: 2, backgroundColor: C.white }} />
                <Text style={{ flex: 1 }}>{t}</Text>
              </View>
            ))}
            <Text style={{ fontSize: 7.6, color: C.gray }}>{m.texts.docsNote}</Text>
          </View>
        )}

        {(m.notes.length > 0 || m.shopping.length > 0 || m.tips.length > 0 || m.cancellation.length > 0) && (
          <View>
            <Sec C={C} t="Lưu ý và điều kiện" icon={ICON.doc} />
            {[...m.shopping, ...m.tips, ...m.notes].map((t, i) => <Item C={C} key={i} text={t} />)}
            {m.cancellation.length > 0 && <Text style={{ fontWeight: 700, color: C.indigo, marginTop: 4, marginBottom: 2 }}>Điều kiện hủy, đổi tour</Text>}
            {m.cancellation.map((t, i) => <Item C={C} key={`c${i}`} text={t} color={C.gray} />)}
          </View>
        )}

        {/* Chốt cuối kiểu A: khối xanh đậm nổi bật + 2 QR */}
        <View wrap={false} style={{ marginTop: 10, borderRadius: 12, backgroundColor: C.royal, borderWidth: 2, borderColor: C.goldSoft, padding: 16, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ position: 'absolute', right: -25, top: -35, width: 120, height: 120, borderRadius: 60, backgroundColor: C.royalSoft, opacity: 0.6 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 8, color: C.goldLight, letterSpacing: 1.6, fontWeight: 700 }}>{m.texts.closingEyebrow}</Text>
            <Text style={{ ...H, fontSize: 17, color: C.white, marginTop: 3 }}>{m.texts.closingTitle}</Text>
            <Text style={{ fontSize: 8.2, color: C.softBlue, marginTop: 5 }}>{m.site.legalName}</Text>
            <Text style={{ fontSize: 8.2, color: C.softBlue }}>{m.site.address}</Text>
            <Text style={{ fontSize: 8.2, color: C.softBlue }}>{[m.site.email, m.site.website].filter(Boolean).join(' · ')}</Text>
            <Text style={{ ...H, fontSize: 20, color: C.goldLight, marginTop: 6 }}>Hotline {m.site.hotline}</Text>
          </View>
          {img.qrZalo && (
            <View style={{ alignItems: 'center', marginLeft: 12 }}>
              <View style={{ backgroundColor: C.white, borderRadius: 8, padding: 4 }}><Image src={img.qrZalo} style={{ width: 66, height: 66 }} /></View>
              <Text style={{ fontSize: 7.4, color: C.white, marginTop: 3 }}>{m.texts.zaloCaption}</Text>
            </View>
          )}
          <View style={{ alignItems: 'center', marginLeft: 12 }}>
            <View style={{ backgroundColor: C.white, borderRadius: 8, padding: 4 }}><Image src={img.qrTour} style={{ width: 66, height: 66 }} /></View>
            <Text style={{ fontSize: 7.4, color: C.white, marginTop: 3 }}>{m.texts.tourQrCaption}</Text>
          </View>
          </View>
          <View style={{ marginTop: 12, paddingTop: 9, borderTopWidth: 1, borderTopColor: C.royalSoft }}>
            <Text style={{ fontSize: 7.4, color: C.goldLight, fontWeight: 700, letterSpacing: 1.2, textAlign: 'center', marginBottom: 6 }}>{m.texts.servicesTitle.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row' }}>
              {m.texts.services.map((label, i) => (
                <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.goldPale, alignItems: 'center', justifyContent: 'center' }}>
                    <Ico C={C} d={SERVICE_ICONS[i] ?? ICON.star} color={C.indigo} size={12} />
                  </View>
                  <Text style={{ fontSize: 7, color: C.white, fontWeight: 600, textAlign: 'center', marginTop: 3 }}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
        <Text style={{ fontSize: 7, color: C.gray, marginTop: 8, textAlign: 'center' }}>
          {m.texts.disclaimer} Bản in ngày {dmy(m.printedOn)}.
        </Text>
        </View>
        {/* Số trang */}
        <View fixed style={{ position: 'absolute', bottom: 12, right: 42 }}>
          <Text style={{ fontSize: 8.4, color: C.indigo, fontWeight: 600 }} render={({ pageNumber, totalPages }) => `Trang ${pageNumber}/${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
