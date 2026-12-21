/* eslint-disable jsx-a11y/alt-text -- @react-pdf Image has no alt prop */
import React from "react";
import {
  Document,
  Image,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { LetterModel } from "@/lib/student-tours/letter/model";

/**
 * Thư ngỏ gửi nhà trường (PDF, A4): bìa ảnh thật, thư, danh mục theo cấp học,
 * "nhà trường nhận được gì", an toàn 3 lớp, lời cam kết, trang liên hệ có QR.
 * Màu nhận diện thương hiệu (xanh hoàng gia + vàng), như mẫu PDF tour đoàn.
 */

export type LetterImages = {
  logo: string;
  cover?: string;
  /** Ảnh thu nhỏ theo thứ tự chương trình trong model (undefined = không ảnh). */
  thumbs: (string | undefined)[];
  qrPage: string;
  qrZalo?: string;
  gallery: string[];
};

const C = {
  navy: "#0B1F5C",
  royal: "#1E3FA8",
  gold: "#B8860B",
  goldSoft: "#D4A93C",
  goldPale: "#FBF1D6",
  cream: "#FDF9F0",
  pale: "#F5F7FB",
  line: "#DFE5EF",
  ink: "#1F2937",
  gray: "#5B6474",
  white: "#FFFFFF",
};
const H = { fontFamily: "PJS", fontWeight: 800 as const };

const s = StyleSheet.create({
  page: {
    fontFamily: "BVP",
    fontSize: 9.8,
    color: C.ink,
    paddingTop: 44,
    paddingBottom: 60,
    paddingHorizontal: 46,
  },
  p: { fontSize: 10.6, lineHeight: 1.6, marginBottom: 8, textAlign: "justify" },
});

const ICON = {
  phone:
    "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  globe:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20 M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6",
  pin: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  book: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  map: "M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z M8 2v16 M16 6v16",
  quote: "M3 21c3 0 7-1 7-8V5H3v8h4 M14 21c3 0 7-1 7-8V5h-7v8h4",
  check: "M20 6 9 17l-5-5",
};

function Ico({
  d,
  color = C.royal,
  size = 11,
}: {
  d: string;
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={d}
        stroke={color}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function Sec({
  title,
  icon,
  minAhead = 90,
}: {
  title: string;
  icon: string;
  minAhead?: number;
}) {
  return (
    <View
      minPresenceAhead={minAhead}
      style={{
        flexDirection: "row",
        alignItems: "center",
        marginTop: 6,
        marginBottom: 12,
      }}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: C.goldPale,
          borderWidth: 1.5,
          borderColor: C.goldSoft,
          alignItems: "center",
          justifyContent: "center",
          marginRight: 9,
        }}
      >
        <Ico d={icon} color={C.navy} size={12} />
      </View>
      <Text style={{ ...H, fontSize: 14, color: C.navy }}>
        {title.toUpperCase()}
      </Text>
      <View
        style={{
          flex: 1,
          height: 1.5,
          backgroundColor: C.goldSoft,
          marginLeft: 10,
        }}
      />
    </View>
  );
}

function Footer({ m }: { m: LetterModel }) {
  return (
    <View
      fixed
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 36,
        backgroundColor: C.cream,
        borderTopWidth: 2,
        borderTopColor: C.goldSoft,
        paddingHorizontal: 46,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Ico d={ICON.phone} color={C.gold} size={10} />
        <Text
          style={{
            fontSize: 9.4,
            fontWeight: 700,
            color: C.navy,
            marginLeft: 4,
          }}
        >
          {m.site.hotline}
        </Text>
        <Text style={{ fontSize: 8.2, color: C.gray, marginLeft: 12 }}>
          {m.site.website}
        </Text>
      </View>
      <Text
        style={{ fontSize: 8.2, color: C.gray }}
        render={({ pageNumber, totalPages }) =>
          `${pageNumber - 1} / ${totalPages - 1}`
        }
      />
    </View>
  );
}

function Cover({ m, img }: { m: LetterModel; img: LetterImages }) {
  const t = m.texts;
  return (
    <Page size="A4" style={{ fontFamily: "BVP", backgroundColor: C.navy }}>
      <View
        style={{ height: 470, position: "relative", backgroundColor: C.royal }}
      >
        {img.cover ? (
          <Image
            src={img.cover}
            style={{ width: "100%", height: 470, objectFit: "cover" }}
          />
        ) : null}
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 120,
            backgroundColor: C.navy,
            opacity: 0.35,
          }}
        />
        <View
          style={{
            position: "absolute",
            top: 30,
            left: 40,
            backgroundColor: C.white,
            borderRadius: 14,
            paddingVertical: 8,
            paddingHorizontal: 14,
          }}
        >
          <Image src={img.logo} style={{ width: 120 }} />
        </View>
      </View>
      <View style={{ height: 5, backgroundColor: C.goldSoft }} />
      <View style={{ paddingHorizontal: 46, paddingTop: 34 }}>
        <Text
          style={{ ...H, fontSize: 46, color: C.goldSoft, letterSpacing: 2 }}
        >
          {t.title}
        </Text>
        <Text
          style={{
            ...H,
            fontSize: 19,
            color: C.white,
            marginTop: 6,
            lineHeight: 1.3,
          }}
        >
          {t.programName}
        </Text>
        <Text
          style={{
            fontSize: 11,
            color: "#C9D3EA",
            marginTop: 12,
            lineHeight: 1.5,
          }}
        >
          {t.subject}
        </Text>
        <View
          style={{
            marginTop: 22,
            borderLeftWidth: 3,
            borderLeftColor: C.goldSoft,
            paddingLeft: 12,
          }}
        >
          <Text
            style={{
              fontSize: 11.5,
              color: C.white,
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            {t.recipient}
          </Text>
        </View>
      </View>
      <View style={{ position: "absolute", left: 46, right: 46, bottom: 30 }}>
        <Text style={{ fontSize: 9, color: "#C9D3EA", marginBottom: 6 }}>
          {m.site.legalName}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Ico d={ICON.phone} color={C.goldSoft} size={10} />
          <Text
            style={{
              fontSize: 10,
              color: C.white,
              fontWeight: 700,
              marginLeft: 4,
            }}
          >
            {m.site.hotline}
          </Text>
          <Text style={{ fontSize: 9, color: "#C9D3EA", marginLeft: 10 }}>
            {m.site.website}
          </Text>
        </View>
      </View>
      {m.cover?.credit ? (
        <Text
          style={{
            position: "absolute",
            top: 452,
            right: 12,
            fontSize: 6.5,
            color: C.white,
          }}
        >{`Ảnh: ${m.cover.credit}`}</Text>
      ) : null}
    </Page>
  );
}

function Letter({ m, img }: { m: LetterModel; img: LetterImages }) {
  const t = m.texts;
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 18,
        }}
      >
        <Image src={img.logo} style={{ width: 104 }} />
        <Text
          style={{
            fontSize: 8.4,
            color: C.gray,
            textAlign: "right",
            maxWidth: 260,
          }}
        >
          {m.site.address}
        </Text>
      </View>
      <Text
        style={{
          ...H,
          fontSize: 24,
          color: C.navy,
          textAlign: "center",
          letterSpacing: 1.5,
        }}
      >
        {t.title}
      </Text>
      <Text
        style={{
          fontSize: 10.4,
          color: C.gray,
          textAlign: "center",
          marginTop: 4,
          fontStyle: "normal",
        }}
      >
        {t.subject}
      </Text>
      <View
        style={{
          alignSelf: "center",
          width: 60,
          height: 2,
          backgroundColor: C.goldSoft,
          marginTop: 10,
          marginBottom: 18,
        }}
      />
      <Text
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: C.navy,
          marginBottom: 12,
        }}
      >
        {t.recipient}
      </Text>
      {t.paragraphs.map((p, i) => (
        <Text key={i} style={s.p}>
          {p}
        </Text>
      ))}
      <View
        wrap={false}
        style={{
          alignSelf: "flex-end",
          alignItems: "center",
          marginTop: 10,
          width: 220,
        }}
      >
        <Text style={{ fontSize: 10.6, fontStyle: "normal", color: C.gray }}>
          {t.closing}
        </Text>
        <Text style={{ ...H, fontSize: 13, color: C.navy, marginTop: 26 }}>
          {t.signerName}
        </Text>
        <Text style={{ fontSize: 9.4, color: C.gray, marginTop: 2 }}>
          {t.signerRole}
        </Text>
      </View>

      {/* Hành trình theo cấp học: dải chặng nhỏ */}
      <View
        wrap={false}
        style={{
          marginTop: 26,
          backgroundColor: C.pale,
          borderRadius: 10,
          padding: 14,
        }}
      >
        <Text
          style={{ ...H, fontSize: 11, color: C.navy, marginBottom: 10 }}
        >{`${m.programCount} chương trình mẫu, chia theo cấp học`}</Text>
        <View style={{ flexDirection: "row" }}>
          {m.levels.map((l, i) => (
            <View
              key={l.name}
              style={{
                flex: 1,
                marginRight: i < m.levels.length - 1 ? 8 : 0,
                backgroundColor: C.white,
                borderRadius: 8,
                borderTopWidth: 3,
                borderTopColor: C.goldSoft,
                padding: 9,
              }}
            >
              <Text
                style={{ fontSize: 8, color: C.gold, fontWeight: 700 }}
              >{`CHẶNG ${i + 1}`}</Text>
              <Text style={{ ...H, fontSize: 11, color: C.navy, marginTop: 2 }}>
                {l.name}
              </Text>
              <Text
                style={{
                  fontSize: 8.4,
                  color: C.gray,
                  marginTop: 3,
                  lineHeight: 1.4,
                }}
              >
                {l.title}
              </Text>
              <Text
                style={{
                  fontSize: 8.4,
                  color: C.royal,
                  fontWeight: 700,
                  marginTop: 4,
                }}
              >{`${l.programs.length} chương trình`}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Catalogue({ m, img }: { m: LetterModel; img: LetterImages }) {
  let index = 0;
  return (
    <View break>
      <Sec title={m.texts.catalogueTitle} icon={ICON.map} />
      {m.texts.catalogueNote ? (
        <Text
          style={{
            fontSize: 9.6,
            color: C.gray,
            lineHeight: 1.5,
            marginBottom: 12,
          }}
        >
          {m.texts.catalogueNote}
        </Text>
      ) : null}
      {m.levels.map((l) => (
        <View key={l.name}>
          <View
            minPresenceAhead={110}
            style={{
              backgroundColor: C.navy,
              borderRadius: 8,
              paddingVertical: 8,
              paddingHorizontal: 12,
              marginTop: 8,
              marginBottom: 8,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 8, color: C.goldSoft, fontWeight: 700 }}>
                {l.badge.toUpperCase()}
              </Text>
              <Text
                style={{ ...H, fontSize: 12.5, color: C.white, marginTop: 2 }}
              >
                {l.title}
              </Text>
            </View>
            <Text
              style={{ fontSize: 9, color: "#C9D3EA" }}
            >{`${l.programs.length} chương trình`}</Text>
          </View>
          {l.programs.map((p) => {
            const thumb = img.thumbs[index++];
            return (
              <View
                key={p.title}
                wrap={false}
                style={{
                  flexDirection: "row",
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                  paddingVertical: 8,
                }}
              >
                {thumb ? (
                  <Image
                    src={thumb}
                    style={{
                      width: 92,
                      height: 66,
                      borderRadius: 6,
                      objectFit: "cover",
                      marginRight: 11,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: 92,
                      height: 66,
                      borderRadius: 6,
                      backgroundColor: C.pale,
                      marginRight: 11,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ico d={ICON.star} color={C.goldSoft} size={18} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      style={{
                        ...H,
                        fontSize: 11,
                        color: C.navy,
                        flex: 1,
                        paddingRight: 8,
                      }}
                    >
                      {p.title}
                    </Text>
                    <Text
                      style={{ fontSize: 8.6, fontWeight: 700, color: C.royal }}
                    >
                      {p.duration}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 8.4,
                      color: C.gold,
                      fontWeight: 600,
                      marginTop: 1,
                    }}
                  >
                    {[p.grades, p.subtitle].filter(Boolean).join(" · ")}
                  </Text>
                  <Text
                    style={{
                      fontSize: 8.8,
                      color: C.ink,
                      lineHeight: 1.45,
                      marginTop: 3,
                    }}
                  >
                    {p.summary}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      marginTop: 4,
                      alignItems: "center",
                    }}
                  >
                    {p.tags.map((tag) => (
                      <Text
                        key={tag.label}
                        style={{
                          fontSize: 7.2,
                          color: C.white,
                          backgroundColor: tag.color,
                          borderRadius: 4,
                          paddingVertical: 1.5,
                          paddingHorizontal: 5,
                          marginRight: 4,
                          fontWeight: 700,
                        }}
                      >
                        {tag.label}
                      </Text>
                    ))}
                    {p.credit ? (
                      <Text
                        style={{
                          fontSize: 6.2,
                          color: C.gray,
                          marginLeft: 4,
                          flex: 1,
                        }}
                      >{`Ảnh: ${p.credit}`}</Text>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Values({ m }: { m: LetterModel }) {
  return (
    <View break>
      {m.benefits.length > 0 && (
        <View>
          <Sec title={m.benefitsTitle} icon={ICON.book} />
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            {m.benefits.map((b) => (
              <View
                key={b.title}
                wrap={false}
                style={{
                  width: "48.5%",
                  backgroundColor: C.pale,
                  borderRadius: 8,
                  padding: 11,
                  marginBottom: 9,
                  borderLeftWidth: 3,
                  borderLeftColor: C.royal,
                }}
              >
                <Text style={{ ...H, fontSize: 10.6, color: C.navy }}>
                  {b.title}
                </Text>
                <Text
                  style={{
                    fontSize: 9,
                    color: C.ink,
                    lineHeight: 1.45,
                    marginTop: 3,
                  }}
                >
                  {b.description}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {m.safety.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <Sec title={m.safetyTitle} icon={ICON.shield} />
          {m.safetyDescription ? (
            <Text style={{ fontSize: 9.6, color: C.gray, marginBottom: 10 }}>
              {m.safetyDescription}
            </Text>
          ) : null}
          <View style={{ flexDirection: "row" }} wrap={false}>
            {m.safety.map((layer, i) => (
              <View
                key={layer.title}
                style={{
                  flex: 1,
                  marginRight: i < m.safety.length - 1 ? 8 : 0,
                  borderWidth: 1,
                  borderColor: C.line,
                  borderRadius: 8,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    backgroundColor: C.navy,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                  }}
                >
                  <Text style={{ ...H, fontSize: 10.4, color: C.white }}>
                    {layer.title}
                  </Text>
                </View>
                <View style={{ padding: 10 }}>
                  {layer.points.map((point) => (
                    <View
                      key={point}
                      style={{ flexDirection: "row", marginBottom: 5 }}
                    >
                      <View style={{ marginTop: 1.5, marginRight: 5 }}>
                        <Ico d={ICON.check} color={C.gold} size={9} />
                      </View>
                      <Text style={{ flex: 1, fontSize: 8.8, lineHeight: 1.4 }}>
                        {point}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {m.pledge && (
        <View
          wrap={false}
          style={{
            marginTop: 18,
            backgroundColor: C.cream,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: C.goldSoft,
            padding: 16,
            flexDirection: "row",
          }}
        >
          <View style={{ marginRight: 10 }}>
            <Ico d={ICON.quote} color={C.goldSoft} size={22} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10.2, lineHeight: 1.6, color: C.ink }}>
              {m.pledge.quote}
            </Text>
            <Text style={{ ...H, fontSize: 11, color: C.navy, marginTop: 8 }}>
              {m.pledge.name}
            </Text>
            {m.pledge.role ? (
              <Text style={{ fontSize: 8.8, color: C.gray }}>
                {m.pledge.role}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

function Contact({ m, img }: { m: LetterModel; img: LetterImages }) {
  const t = m.texts;
  const rows: [string, string][] = [
    [ICON.phone, m.site.hotline],
    [ICON.mail, m.site.email],
    [ICON.globe, m.site.website],
    [ICON.pin, m.site.address],
  ];
  return (
    <View break>
      {img.gallery.length > 0 && (
        <View>
          <Sec title={m.galleryTitle} icon={ICON.star} />
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            {img.gallery.map((src, i) => (
              <Image
                key={i}
                src={src}
                style={{
                  width: "32.3%",
                  height: 118,
                  borderRadius: 8,
                  objectFit: "cover",
                  marginBottom: 7,
                }}
              />
            ))}
          </View>
        </View>
      )}
      <View
        wrap={false}
        style={{
          marginTop: 18,
          backgroundColor: C.royal,
          borderRadius: 14,
          padding: 22,
        }}
      >
        <Text style={{ ...H, fontSize: 16, color: C.white }}>
          {t.contactTitle}
        </Text>
        {t.contactNote ? (
          <Text
            style={{
              fontSize: 9.6,
              color: "#DCE3F5",
              marginTop: 4,
              lineHeight: 1.5,
            }}
          >
            {t.contactNote}
          </Text>
        ) : null}
        <View
          style={{
            flexDirection: "row",
            marginTop: 14,
            alignItems: "flex-start",
          }}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            {rows
              .filter(([, value]) => value)
              .map(([icon, value]) => (
                <View
                  key={icon}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    marginBottom: 6,
                  }}
                >
                  <Ico d={icon} color={C.goldSoft} size={11} />
                  <Text
                    style={{
                      fontSize: 9.6,
                      color: C.white,
                      marginLeft: 6,
                      flex: 1,
                    }}
                  >
                    {value}
                  </Text>
                </View>
              ))}
            <Text style={{ fontSize: 8.6, color: "#DCE3F5", marginTop: 4 }}>
              {m.site.legalName}
            </Text>
          </View>
          {[
            [img.qrPage, t.qrPageLabel],
            [img.qrZalo, t.qrZaloLabel],
          ]
            .filter((x): x is [string, string] => Boolean(x[0]))
            .map(([src, label]) => (
              <View
                key={label}
                style={{ alignItems: "center", marginLeft: 10, width: 92 }}
              >
                <View
                  style={{
                    backgroundColor: C.white,
                    borderRadius: 8,
                    padding: 5,
                  }}
                >
                  <Image src={src} style={{ width: 80, height: 80 }} />
                </View>
                <Text
                  style={{
                    fontSize: 7.6,
                    color: C.white,
                    textAlign: "center",
                    marginTop: 5,
                  }}
                >
                  {label}
                </Text>
              </View>
            ))}
        </View>
      </View>
    </View>
  );
}

export function LetterDocument({
  m,
  img,
}: {
  m: LetterModel;
  img: LetterImages;
}) {
  return (
    <Document
      title={`${m.texts.title} – ${m.texts.programName}`}
      author={m.site.legalName}
      creator={m.site.legalName}
      producer={m.site.website}
    >
      <Cover m={m} img={img} />
      <Page size="A4" style={s.page}>
        <Footer m={m} />
        <Letter m={m} img={img} />
        <Catalogue m={m} img={img} />
        <Values m={m} />
        <Contact m={m} img={img} />
      </Page>
    </Document>
  );
}
