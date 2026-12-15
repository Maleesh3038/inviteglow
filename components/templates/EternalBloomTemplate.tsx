"use client"
import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase, Couple } from '@/lib/supabase'
import FooterSocial from '@/components/shared/FooterSocial'

const DEFAULT_PHOTO = "/images/hero-floral.png"
const DEFAULT_COVER_VIDEO = "https://eqacrwhbrfqcnlgegvtl.supabase.co/storage/v1/object/public/wedding-photos/videos/eternal-bloom-cover.mp4"
const DEFAULT_SONG_URL = "/audio/calm-wedding.mp3"
const DEFAULT_SONG_TITLE = "Calm Wedding Theme"
const DEFAULT_SONG_ARTIST = "InviteGlow"

// Botanical, lush-green palette — moss/sage tones on warm ivory.
const DEFAULT_PALETTE = {
  primary: "#5c7a52",
  primaryLight: "#b9cdae",
  dark: "#2d3d28",
  cream: "#f8f6ee",
  muted: "#8a9a80",
}

// ── Leaf divider — the signature organic motif for this template, used
// instead of geometric dots/diamonds anywhere Ceylon Elegance-style
// dividers would normally go. ──
// ── Floating bottom nav bar — modern narrow pill (not edge-to-edge),
// quick jump to key sections, plus a raised music toggle on the right. ──
// ── Auto-shrinks the couple-name script font for longer names so they
// never overflow the screen width on mobile — short names (e.g. "Amal")
// get the full large size, longer ones (e.g. "Nathasha") step down. ──
// ── Per-element text style overrides. Reads couple.text_styles (set from
// the "Customise Fonts" panel in the couple's dashboard) and merges a
// color/font/bold override on top of the template's own default styling.
// A missing key simply falls back to the template default — nothing
// breaks for invitations that never touch that panel. ──
type TextStyleEntry = { color?: string; font?: string; bold?: boolean }
function useTextStyles(couple: any) {
  const map: Record<string, TextStyleEntry> = couple?.text_styles || {}
  return (key: string, fallback: React.CSSProperties = {}): React.CSSProperties => {
    const s = map[key]
    if (!s) return fallback
    return {
      ...fallback,
      ...(s.color ? { color: s.color } : {}),
      ...(s.font && s.font !== 'inherit' ? { fontFamily: s.font } : {}),
      ...(s.bold ? { fontWeight: 700 } : {}),
    }
  }
}

// `scale` lets one couple's cover names run a bit smaller than the
// default sizing below (e.g. when switching to a clearer, bolder font
// that already reads larger at the same size) without changing the
// scale for every other invitation using this template.
function coupleNameFontSize(name: string, scale: number = 1): string {
  const len = (name || '').length
  const [min, vw, max] = len > 12 ? [1.4, 5.5, 1.9] : len > 9 ? [1.7, 6.5, 2.3] : len > 6 ? [2.0, 7.5, 2.8] : [2.4, 8.5, 3.4]
  return `clamp(${(min * scale).toFixed(2)}rem,${(vw * scale).toFixed(2)}vw,${(max * scale).toFixed(2)}rem)`
}

// anjana-nipuni- only: "5" -> "5th", "22" -> "22nd", etc., for the Date row
// on the event card — every other invitation keeps the plain "5 December
// 2026" style from toLocaleDateString.
function ordinalSuffix(day: number): string {
  const v = day % 100
  if (v >= 11 && v <= 13) return 'th'
  switch (day % 10) {
    case 1: return 'st'
    case 2: return 'nd'
    case 3: return 'rd'
    default: return 'th'
  }
}

// Same idea, for the "Bride & Groom" combined single-line treatment used
// in the hero band further down — combined length matters here, not
// either name individually, since both sit on one line together.
function combinedNameFontSize(bride: string, groom: string): string {
  const len = (bride || '').length + (groom || '').length
  if (len > 22) return "clamp(1.1rem,4.5vw,1.5rem)"
  if (len > 17) return "clamp(1.4rem,5.2vw,1.8rem)"
  if (len > 13) return "clamp(1.6rem,6vw,2.2rem)"
  if (len > 10) return "clamp(1.9rem,6.8vw,2.7rem)"
  return "clamp(2.2rem,7.5vw,3.1rem)"
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function BottomNavBar({ primary, accent = "#8aa87e", dark, mapsUrl, hasWishes, hasGallery, audioRef }: {
  primary: string; accent?: string; dark: string; mapsUrl: string; hasWishes: boolean; hasGallery: boolean; audioRef: React.RefObject<HTMLAudioElement | null>
}) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    setPlaying(!a.paused)
    return () => { a.removeEventListener('play', onPlay); a.removeEventListener('pause', onPause) }
  }, [audioRef])

  const toggleMusic = () => {
    const a = audioRef.current
    if (!a) return
    a.paused ? a.play().catch(() => {}) : a.pause()
  }

  const iconBtn = (onClick: () => void, label: string, path: React.ReactElement, key: string) => (
    <button key={key} onClick={onClick} aria-label={label} style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, background: 'transparent',
      border: 'none', cursor: 'pointer', color: dark, opacity: 0.8, padding: '2px 4px',
    }}>
      <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{path}</svg>
      <span style={{ fontSize: 8, letterSpacing: '0.02em' }}>{label}</span>
    </button>
  )

  return (
    <div style={{
      position: 'fixed', bottom: 18, left: '50%', transform: 'translateX(-50%)',
      width: 'calc(100% - 40px)', maxWidth: 400, zIndex: 100,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-evenly',
        background: 'rgba(255,255,255,0.98)', borderRadius: 100, border: '1px solid rgba(45,61,40,0.08)',
        boxShadow: '0 10px 30px rgba(45,61,40,0.18)', padding: '10px 18px', paddingRight: 56, position: 'relative',
      }}>
        {hasWishes && iconBtn(() => scrollToId('wishes'), 'Wishes', <path d="M12 20.5s-7.5-4.9-9.8-9.3C.6 8 2 4.7 5.2 4a4.6 4.6 0 016.8 2.3A4.6 4.6 0 0118.8 4C22 4.7 23.4 8 21.8 11.2 19.5 15.6 12 20.5 12 20.5z" />, 'wishes')}
        {iconBtn(() => scrollToId('savethedate'), 'Save Date', <><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>, 'savedate')}
        {hasGallery && iconBtn(() => scrollToId('gallery'), 'Gallery', <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="M21 16l-5.2-5.2a2 2 0 00-2.8 0L4 19" /></>, 'gallery')}
        {iconBtn(() => scrollToId('contact'), 'Contact', <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3.5 6.5L12 13l8.5-6.5" /></>, 'contact')}
        {mapsUrl && (
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, color: dark, opacity: 0.8,
            textDecoration: 'none', padding: '2px 4px',
          }}>
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s7-7.5 7-12.5A7 7 0 105 9.5C5 14.5 12 22 12 22z" /><circle cx="12" cy="9.5" r="2.5" />
            </svg>
            <span style={{ fontSize: 8 }}>Location</span>
          </a>
        )}

        {/* Raised music toggle, floating on the right edge of the pill */}
        <button onClick={toggleMusic} aria-label={playing ? 'Pause music' : 'Play music'} style={{
          position: 'absolute', right: 4, top: -16,
          width: 46, height: 46, borderRadius: '50%', border: '3px solid #fff',
          background: `linear-gradient(135deg,${primary},${accent})`, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          boxShadow: '0 6px 16px rgba(45,61,40,0.35)',
        }}>
          {playing ? (
            <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none" />
              <path d="M16.5 9a3.5 3.5 0 010 6M19 6.5a7 7 0 010 11" />
            </svg>
          ) : (
            <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none" />
              <path d="M16.5 9l5 6M21.5 9l-5 6" />
            </svg>
          )}
        </button>
      </div>
    </div>
  )
}

// ── Contact Numbers — click-to-call and WhatsApp buttons. Reads the
// flexible `contacts` list first; if that's empty, falls back to the
// classic bride_phone/groom_phone fields so older invitations keep
// showing their existing numbers with no data lost. ──
function ContactRow({ name, phone, primary, nameColor = '#2d3d28', phoneColor = '#8a9a80', waLogo }: { name: string; phone: string; primary: string; nameColor?: string; phoneColor?: string; waLogo?: boolean }) {
  const digitsOnly = phone.replace(/\D/g, '')
  const waNumber = digitsOnly.startsWith('0') ? `94${digitsOnly.slice(1)}` : digitsOnly
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#fff', border: `1px solid ${primary}22`, borderRadius: 14, padding: '12px 16px', boxShadow: '0 2px 10px rgba(0,0,0,0.04)' }}>
      <div style={{ minWidth: 0 }}>
        {name ? (
          <>
            <div style={{ fontSize: 13, fontWeight: 700, color: nameColor, fontFamily: "'Inter',sans-serif" }}>{name}</div>
            <div style={{ fontSize: 12, color: phoneColor, marginTop: 2 }}>{phone}</div>
          </>
        ) : (
          <div style={{ fontSize: 13, fontWeight: 700, color: nameColor, fontFamily: "'Inter',sans-serif" }}>{phone}</div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        <a href={`tel:${digitsOnly}`} aria-label={name ? `Call ${name}` : `Call ${phone}`} style={{
          width: 36, height: 36, borderRadius: '50%', background: `${primary}1a`, color: primary,
          display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none',
        }}>
          <svg width={16} height={16} viewBox="0 0 24 24" fill={primary}>
            <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.46.57 3.58a1 1 0 01-.25 1.01z" />
          </svg>
        </a>
        <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer" aria-label={name ? `WhatsApp ${name}` : `WhatsApp ${phone}`} style={{
          width: 36, height: 36, borderRadius: '50%', background: '#25d366', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none',
        }}>
          {waLogo ? (
            // dilshika-niran- only: the official WhatsApp logo glyph (speech bubble with a phone).
            <svg width={20} height={20} viewBox="0 0 24 24" fill="#fff"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
          ) : (
          <svg width={16} height={16} viewBox="0 0 24 24" fill="#fff">
            <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3M12 2a10 10 0 00-8.5 15.3L2 22l4.8-1.3A10 10 0 1012 2z" />
          </svg>
          )}
        </a>
      </div>
    </div>
  )
}

function LeafDivider({ color, size = 20, icon }: { color: string; size?: number; icon?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
      <div style={{ width: 34, height: 1, background: color, opacity: 0.4 }} />
      {icon ? <span style={{ fontSize: size * 1.3, lineHeight: 1 }}>{icon}</span> : (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M12 2C7 6 4 11 4 15a8 8 0 0016 0c0-4-3-9-8-13z" fill={color} opacity="0.8" />
        <path d="M12 4v16" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
      </svg>)}
      <div style={{ width: 34, height: 1, background: color, opacity: 0.4 }} />
    </div>
  )
}

// ── Guest intro screen ──
function GuestIntroScreen({ guestName, onDone, primary, primaryLight, dark, cream, midTint = "#eef2e6", icon, tagline }: {
  guestName: string; onDone: () => void; primary: string; primaryLight: string; dark: string; cream: string; midTint?: string; icon?: string; tagline?: string
}) {
  return (
    <motion.div key="intro" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1, ease: "easeInOut" }}
      style={{
        position: "fixed", inset: 0, zIndex: 200,
        background: `linear-gradient(160deg, ${cream} 0%, ${midTint} 45%, ${cream} 100%)`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        textAlign: "center", padding: "2rem", overflow: "hidden",
      }}>
      <div style={{ position: "absolute", width: 300, height: 300, borderRadius: "50%", background: `radial-gradient(circle, ${primaryLight}44, transparent)`, top: "22%", left: "50%", transform: "translateX(-50%)" }} />
      <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [0.4, 1.1, 1], opacity: 1 }} transition={{ duration: 1.1, ease: "easeOut", delay: 0.2 }}
        style={{ position: "relative", zIndex: 1, marginBottom: "1.6rem" }}>
        <LeafDivider color={primary} size={22} icon={icon} />
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.9 }} style={{ position: "relative", zIndex: 1, marginBottom: "1rem" }}>
        <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "clamp(1.9rem,6.5vw,2.7rem)", color: dark, lineHeight: 1.2 }}>
          Dear <span style={{ color: primary, fontWeight: 600 }}>{guestName}</span>,
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, letterSpacing: "0.1em" }} animate={{ opacity: 1, letterSpacing: "0.4em" }} transition={{ duration: 0.9, delay: 1.6 }}
        style={{ fontSize: 10, textTransform: "uppercase", color: `${primary}cc`, fontFamily: "'Inter',sans-serif" }}>
        {tagline || "Where Love Blooms"}
      </motion.div>
      <motion.div style={{ position: "absolute", bottom: 0, left: 0, height: 3, background: `linear-gradient(to right,${primary},${primaryLight})`, borderRadius: 100 }}
        initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 5, ease: "linear", delay: 0.4 }} onAnimationComplete={onDone} />
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 2 }} onClick={onDone}
        style={{ position: "absolute", bottom: 20, right: 20, background: "transparent", border: "none", cursor: "pointer", fontSize: 12, color: primary, fontFamily: "'Inter',sans-serif", letterSpacing: "0.1em" }}>
        Skip →
      </motion.button>
    </motion.div>
  )
}

// ── Countdown ──
function Countdown({ targetDate, dark, tint = "#eef2e6", labelColor = "#7a8a70" }: { targetDate: string; dark: string; tint?: string; labelColor?: string }) {
  const [t, setT] = useState({ d: "00", h: "00", m: "00", s: "00" })
  useEffect(() => {
    const tick = () => {
      const diff = new Date(targetDate).getTime() - Date.now(); if (diff <= 0) return
      setT({
        d: String(Math.floor(diff / 86400000)).padStart(2, "0"), h: String(Math.floor(diff % 86400000 / 3600000)).padStart(2, "0"),
        m: String(Math.floor(diff % 3600000 / 60000)).padStart(2, "0"), s: String(Math.floor(diff % 60000 / 1000)).padStart(2, "0"),
      })
    }
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id)
  }, [targetDate])
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 8, maxWidth: 340, margin: "0 auto" }}>
      {[["Days", t.d], ["Hours", t.h], ["Minutes", t.m], ["Seconds", t.s]].map(([l, v]) => (
        <div key={l} style={{ flex: 1, textAlign: "center", background: tint, borderRadius: "50% 50% 40% 40% / 60% 60% 40% 40%", padding: "12px 3px" }}>
          <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: "1.5rem", color: dark, fontWeight: 700, lineHeight: 1 }}>{v}</div>
          <div style={{ fontSize: 7.5, letterSpacing: "0.12em", textTransform: "uppercase", color: labelColor, marginTop: 5 }}>{l}</div>
        </div>
      ))}
    </div>
  )
}

// ── Music Player ──
function MusicPlayerUI({ title, artist, audioRef, primary, primaryLight, dark, muted }: { title: string; artist: string; audioRef: React.RefObject<HTMLAudioElement | null>; primary: string; primaryLight: string; dark: string; muted: string }) {
  const [playing, setPlaying] = useState(false); const [prog, setProg] = useState(0)
  useEffect(() => {
    const a = audioRef.current; if (!a) return
    const onPlay = () => setPlaying(true), onPause = () => setPlaying(false), onTime = () => { if (a.duration) setProg((a.currentTime / a.duration) * 100) }
    a.addEventListener('play', onPlay); a.addEventListener('pause', onPause); a.addEventListener('timeupdate', onTime)
    setPlaying(!a.paused)
    return () => { a.removeEventListener('play', onPlay); a.removeEventListener('pause', onPause); a.removeEventListener('timeupdate', onTime) }
  }, [audioRef])
  const toggle = () => { const a = audioRef.current; if (!a) return; a.paused ? a.play().catch(() => {}) : a.pause() }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#fff", borderRadius: 16, padding: 16, border: `1px solid ${primaryLight}` }}>
      <div style={{ width: 46, height: 46, borderRadius: "50% 50% 40% 40% / 60% 60% 40% 40%", background: `linear-gradient(135deg,${primaryLight},${primary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0, animation: playing ? "spin 4s linear infinite" : "none" }}>🎵</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: dark }}>{title}</div>
        <div style={{ fontSize: 11, color: muted, marginTop: 2 }}>{artist}</div>
        <div style={{ height: 3, background: `${primary}26`, borderRadius: 100, marginTop: 8 }}>
          <div style={{ height: "100%", width: `${prog}%`, background: `linear-gradient(to right,${primary},${primaryLight})`, borderRadius: 100, transition: "width 0.3s" }} />
        </div>
      </div>
      <button onClick={toggle} style={{ width: 40, height: 40, borderRadius: "50%", background: dark, border: "none", color: "#fff", cursor: "pointer", fontSize: 14, flexShrink: 0 }}>{playing ? "⏸" : "▶"}</button>
    </div>
  )
}

// ── RSVP ──
function RSVP({ coupleId, askDrinking, primary, dark, cream, muted, guestName, simpleForm, icon }: { coupleId: string; askDrinking: boolean; primary: string; dark: string; cream: string; muted: string; guestName: string; simpleForm?: boolean; icon?: string }) {
  const [name, setName] = useState(guestName || ""); const [guestCount, setGuestCount] = useState(1)
  const [step, setStep] = useState<"form" | "count" | "drinking" | "done">("form")
  const [finalResponse, setFinalResponse] = useState<"yes" | "no">("yes"); const [saving, setSaving] = useState(false)
  const save = async (response: "yes" | "no", drinking: "yes" | "no" | null, count: number) => {
    setSaving(true)
    const { error } = await supabase.from('rsvps').insert([{ couple_id: coupleId, guest_name: name.trim(), response, drinking, guest_count: count }])
    setSaving(false); if (!error) { setFinalResponse(response); setStep("done") }
  }
  const inputStyle: React.CSSProperties = { width: "100%", padding: "13px 16px", borderRadius: 10, border: `1px solid ${primary}33`, background: cream, color: dark, fontSize: 14, outline: "none", marginBottom: 12, fontFamily: "'Inter',sans-serif" }
  // anjana-nipuni- and nipuni-anjana- only: a single-page RSVP form (name,
  // phone, attendance as two stacked buttons, guest count, message) instead
  // of this template's default multi-step wizard — requested to match a
  // reference screenshot from another invitation.
  if (simpleForm) return <SimpleRSVP coupleId={coupleId} primary={primary} dark={dark} cream={cream} muted={muted} guestName={guestName} />
  return (
    <div style={{ padding: "0 1.5rem 2.4rem", textAlign: "center" }}>
      <LeafDivider color={primary} icon={icon} />
      <div style={{ fontSize: 10, letterSpacing: "0.3em", textTransform: "uppercase", color: primary, margin: "16px 0 8px", fontWeight: 700 }}>Be Our Guest</div>
      <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.8rem", color: dark, marginBottom: 24 }}>Will You Join Us?</div>
      <div style={{ background: "#fff", borderRadius: 20, padding: 24, maxWidth: 380, margin: "0 auto", boxShadow: "0 4px 20px rgba(45,61,40,0.08)" }}>
        {step === "form" && (
          <>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" style={inputStyle} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => name.trim() && setStep("count")} style={{ padding: 13, borderRadius: 10, background: primary, color: "#fff", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>✓ Accept</button>
              <button onClick={() => name.trim() && save("no", null, 1)} disabled={saving} style={{ padding: 13, borderRadius: 10, background: "transparent", color: muted, border: `1px solid ${primary}33`, cursor: "pointer", fontSize: 12, opacity: saving ? 0.6 : 1 }}>{saving ? "..." : "✗ Decline"}</button>
            </div>
          </>
        )}
        {step === "count" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ fontSize: 13, color: dark, fontWeight: 600, marginBottom: 16 }}>How many people, including you?</div>
            {/* Swipe-friendly picker — a native select renders as the
                phone's own scroll/swipe wheel on tap (iOS and Android both
                do this automatically), which is far easier on a small
                screen than tapping tiny +/- buttons one at a time. */}
            <div style={{ position: "relative", marginBottom: 6 }}>
              <select value={guestCount} onChange={e => setGuestCount(Number(e.target.value))}
                style={{
                  width: "100%", textAlign: "center", textAlignLast: "center", fontFamily: "'Inter',sans-serif",
                  fontSize: "1.1rem", fontWeight: 700, color: dark, background: `${primary}0d`, border: `1px solid ${primary}33`,
                  borderRadius: 10, padding: "8px 0", outline: "none", cursor: "pointer",
                  WebkitAppearance: "none", MozAppearance: "none", appearance: "none",
                }}>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
              <div style={{ position: "absolute", right: 18, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: primary, fontSize: 13 }}>▾</div>
            </div>
            <div style={{ fontSize: 10, color: muted, letterSpacing: "0.08em", marginBottom: 16 }}>Swipe to choose</div>
            <button onClick={() => askDrinking ? setStep("drinking") : save("yes", null, guestCount)} disabled={saving} style={{ width: "100%", padding: 13, borderRadius: 10, background: primary, color: "#fff", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, opacity: saving ? 0.6 : 1 }}>{saving ? "..." : "Continue →"}</button>
          </motion.div>
        )}
        {step === "drinking" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ fontSize: 12, color: muted, marginBottom: 14 }}>Will you be having alcohol?</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => save("yes", "yes", guestCount)} disabled={saving} style={{ padding: 13, borderRadius: 10, background: `${primary}1a`, color: primary, border: `1px solid ${primary}44`, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>🍷 Yes</button>
              <button onClick={() => save("yes", "no", guestCount)} disabled={saving} style={{ padding: 13, borderRadius: 10, background: `${primary}1a`, color: primary, border: `1px solid ${primary}44`, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>🥤 No</button>
            </div>
          </motion.div>
        )}
        {step === "done" && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{finalResponse === "yes" ? (icon || "🌿") : "🙏"}</div>
            <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.3rem", color: primary, marginBottom: 4 }}>{finalResponse === "yes" ? `See you there, ${name}!` : `We'll miss you, ${name}.`}</div>
            <div style={{ fontSize: 12, color: muted }}>{finalResponse === "yes" ? (guestCount > 1 ? `Party of ${guestCount} confirmed!` : "We can't wait to celebrate with you.") : "Thank you for letting us know."}</div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

// ── Single-page RSVP form (anjana-nipuni- and nipuni-anjana- only) — name,
// phone, attendance (two stacked buttons), guest count and a message, all
// on one screen instead of the template's default multi-step wizard.
// `guest_phone` / `guest_message` are separate nullable columns on `rsvps`
// (see add_rsvp_phone_message_columns.sql) — older invitations that still
// use the multi-step RSVP above never set them, so they simply stay null.
function SimpleRSVP({ coupleId, primary, dark, cream, muted, guestName }: { coupleId: string; primary: string; dark: string; cream: string; muted: string; guestName: string }) {
  const [name, setName] = useState(guestName || "")
  const [phone, setPhone] = useState("")
  const [response, setResponse] = useState<"yes" | "no" | null>(null)
  const [guestCount, setGuestCount] = useState("1")
  const [message, setMessage] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState(false)

  const fieldLabelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: dark, marginBottom: 8, display: "block", fontFamily: "'Inter',sans-serif" }
  const requiredMark: React.CSSProperties = { color: primary }
  const inputStyle: React.CSSProperties = { width: "100%", padding: "13px 16px", borderRadius: 12, border: `1.5px solid ${primary}`, background: "#fff", color: dark, fontSize: 14, outline: "none", marginBottom: 20, fontFamily: "'Inter',sans-serif", boxSizing: "border-box" }

  const submit = async () => {
    if (!name.trim()) { setError("Please enter your name."); return }
    if (!response) { setError("Please let us know if you can make it."); return }
    setSaving(true); setError("")
    const { error: err } = await supabase.from('rsvps').insert([{
      couple_id: coupleId, guest_name: name.trim(), response,
      guest_count: response === "yes" ? (parseInt(guestCount, 10) || 1) : 1,
      guest_phone: phone.trim() || null, guest_message: message.trim() || null,
    }])
    setSaving(false)
    if (err) { setError("Something went wrong — please try again."); return }
    setDone(true)
  }

  if (done) {
    return (
      <div style={{ padding: "0 1.5rem 2.4rem", textAlign: "center" }}>
        <LeafDivider color={primary} />
        <div style={{ background: "#fff", borderRadius: 20, padding: 28, maxWidth: 380, margin: "16px auto 0", boxShadow: "0 4px 20px rgba(45,61,40,0.08)" }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>{response === "yes" ? "🌿" : "🙏"}</div>
          <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.3rem", color: primary, marginBottom: 4 }}>
            {response === "yes" ? `See you there, ${name}!` : `We'll miss you, ${name}.`}
          </div>
          <div style={{ fontSize: 12, color: muted }}>
            {response === "yes" ? "We can't wait to celebrate with you." : "Thank you for letting us know."}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: "0 1.5rem 2.4rem", textAlign: "center" }}>
      {/* Guest Name / Phone Number placeholder text in red (primary) instead
          of the browser's default grey — ::placeholder needs real CSS, an
          inline style prop can't target it, so this scoped rule does it. */}
      <style>{`.simple-rsvp-input::placeholder { color: ${primary}; opacity: 0.75; }`}</style>
      <LeafDivider color={primary} />
      <div style={{ fontSize: 10, letterSpacing: "0.3em", textTransform: "uppercase", color: primary, margin: "16px 0 8px", fontWeight: 700 }}>Be Our Guest</div>
      <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.8rem", color: dark, marginBottom: 24 }}>We would love to have you celebrate with us</div>
      <div style={{ background: "#fff", borderRadius: 20, padding: 24, maxWidth: 380, margin: "0 auto", boxShadow: "0 4px 20px rgba(45,61,40,0.08)", textAlign: "left" }}>
        <label style={{ ...fieldLabelStyle, color: primary }}>Guest Name <span style={requiredMark}>*</span></label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" className="simple-rsvp-input" style={inputStyle} />

        <label style={fieldLabelStyle}>Phone Number <span style={{ color: muted, fontWeight: 400 }}>(optional)</span></label>
        <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="07XX XXX XXXX" className="simple-rsvp-input" style={inputStyle} />

        <label style={fieldLabelStyle}>Attendance <span style={requiredMark}>*</span></label>
        <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
          <button type="button" onClick={() => setResponse("yes")} style={{
            padding: 14, borderRadius: 12, border: `1.5px solid ${response === "yes" ? primary : `${primary}33`}`,
            background: response === "yes" ? primary : "#fff", color: response === "yes" ? "#fff" : dark,
            cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "'Inter',sans-serif",
          }}>Joyfully Accept</button>
          <button type="button" onClick={() => setResponse("no")} style={{
            padding: 14, borderRadius: 12, border: `1.5px solid ${response === "no" ? primary : `${primary}33`}`,
            background: response === "no" ? primary : "#fff", color: response === "no" ? "#fff" : dark,
            cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "'Inter',sans-serif",
          }}>Regretfully Decline</button>
        </div>

        {response === "yes" && (
          <>
            <label style={fieldLabelStyle}>Number of Guests</label>
            <input type="number" min={1} value={guestCount} onChange={e => setGuestCount(e.target.value)} style={inputStyle} />
          </>
        )}

        <label style={fieldLabelStyle}>Message <span style={{ color: muted, fontWeight: 400 }}>(optional)</span></label>
        <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Share your wishes for the couple..." rows={3}
          style={{ ...inputStyle, resize: "vertical", fontFamily: "'Inter',sans-serif" }} />

        {error && <div style={{ color: "#b3261e", fontSize: 12, marginBottom: 14, marginTop: -8 }}>{error}</div>}

        <button type="button" onClick={submit} disabled={saving} style={{
          width: "100%", padding: 15, borderRadius: 12, background: primary, color: "#fff", border: "none",
          cursor: saving ? "default" : "pointer", fontSize: 14, fontWeight: 700, fontFamily: "'Inter',sans-serif",
          opacity: saving ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}>
          {saving ? "Sending..." : <>➤ Send RSVP</>}
        </button>
      </div>
    </div>
  )
}

// ── Seat Finder ──
function SeatFinder({ seats, primary, dark, cream, muted }: { seats: Record<string, string>; primary: string; dark: string; cream: string; muted: string }) {
  const [q, setQ] = useState(""); const [res, setRes] = useState("")
  const search = () => {
    const query = q.trim().toLowerCase()
    if (!query) { setRes("Please enter your name."); return }
    const found = Object.keys(seats || {}).find(k => query.includes(k) || k.includes(query))
    setRes(found ? `You are seated at ${seats[found]}` : "Name not found. Please contact the couple.")
  }
  return (
    <div>
      <div style={{ display: "flex", gap: 10 }}>
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} placeholder="Enter your name..." style={{ flex: 1, padding: "13px 16px", borderRadius: 10, border: `1px solid ${primary}33`, background: cream, color: dark, fontSize: 14, outline: "none", fontFamily: "'Inter',sans-serif" }} />
        <button onClick={search} style={{ padding: "13px 20px", borderRadius: 10, background: dark, color: "#fff", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Search</button>
      </div>
      {res && <div style={{ marginTop: 12, fontSize: 14, color: res.startsWith("You") ? primary : muted, fontWeight: res.startsWith("You") ? 600 : 400 }}>{res}</div>}
    </div>
  )
}

// ── Guest Wishes Wall ──────────────────────────────────────────────
type WishMedia = { url: string; type: 'photo' | 'video' }
type Wish = {
  id: string; couple_id: string; guest_name: string; message: string
  photo_url: string | null; video_url: string | null; media: WishMedia[] | null; created_at: string
}

async function uploadWishMedia(file: File, coupleId: string): Promise<{ url: string; isVideo: boolean }> {
  const isVideo = file.type.startsWith('video/')
  const ext = file.name.split('.').pop() || (isVideo ? 'mp4' : 'jpg')
  const path = `${coupleId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from('wishes').upload(path, file, { cacheControl: '3600', upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from('wishes').getPublicUrl(path)
  return { url: data.publicUrl, isVideo }
}

function getWishMedia(w: Wish): WishMedia[] {
  if (w.media && w.media.length > 0) return w.media
  if (w.photo_url) return [{ url: w.photo_url, type: 'photo' }]
  if (w.video_url) return [{ url: w.video_url, type: 'video' }]
  return []
}

function WishLightbox({ media, index, onIndex, onClose }: { media: WishMedia[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const current = media[index]
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(24,32,20,0.92)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div onClick={e => e.stopPropagation()} style={{ position: "relative", maxWidth: "92vw", maxHeight: "86vh" }}>
        {current.type === 'video' ? (
          <video src={current.url} controls autoPlay style={{ maxWidth: "92vw", maxHeight: "86vh", display: "block", borderRadius: 10 }} />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={current.url} alt="" style={{ maxWidth: "92vw", maxHeight: "86vh", display: "block", borderRadius: 10, objectFit: "contain" }} />
        )}
        <button onClick={onClose} aria-label="Close" style={{ position: "absolute", top: -40, right: 0, background: "transparent", border: "none", color: "#fff", fontSize: 26, cursor: "pointer", lineHeight: 1 }}>×</button>
        {media.length > 1 && (
          <>
            <button onClick={() => onIndex((index - 1 + media.length) % media.length)} aria-label="Previous" style={{ position: "absolute", left: -18, top: "50%", transform: "translate(-100%,-50%)", width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 20, cursor: "pointer" }}>‹</button>
            <button onClick={() => onIndex((index + 1) % media.length)} aria-label="Next" style={{ position: "absolute", right: -18, top: "50%", transform: "translate(100%,-50%)", width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 20, cursor: "pointer" }}>›</button>
            <div style={{ position: "absolute", bottom: -30, left: "50%", transform: "translateX(-50%)", color: "#fff", fontSize: 12, opacity: 0.8 }}>{index + 1} / {media.length}</div>
          </>
        )}
      </div>
    </div>
  )
}

function WishMediaGrid({ media, onOpen }: { media: WishMedia[]; onOpen: (index: number) => void }) {
  if (media.length === 0) return null
  const shown = media.slice(0, 4)
  const isSingle = media.length === 1
  return (
    <div style={{ display: "grid", gridTemplateColumns: isSingle ? "1fr" : "repeat(2, 1fr)", gap: 4, marginBottom: 6, borderRadius: 10, overflow: "hidden" }}>
      {shown.map((m, idx) => {
        const isMoreTile = idx === 3 && media.length > 4
        return (
          <div key={idx} onClick={() => onOpen(idx)} style={{ position: "relative", cursor: "pointer", overflow: "hidden", height: isSingle ? 140 : undefined, aspectRatio: isSingle ? undefined : "1 / 1", background: "#000" }}>
            {isSingle && m.type === 'photo' && (
              <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${m.url})`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(16px) brightness(0.7)", transform: "scale(1.15)" }} />
            )}
            {m.type === 'video' ? (
              <video src={m.url} muted style={{ position: isSingle ? "relative" : "static", zIndex: 1, width: "100%", height: "100%", objectFit: isSingle ? "contain" : "cover", display: "block" }} />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={m.url} alt="" style={{ position: isSingle ? "relative" : "static", zIndex: 1, width: "100%", height: "100%", objectFit: isSingle ? "contain" : "cover", display: "block" }} />
            )}
            {isMoreTile && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(24,32,20,0.55)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 18, fontWeight: 700, zIndex: 2 }}>+{media.length - 4}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function WishesWall({ coupleId, primary, primaryLight, dark, cream, muted }: { coupleId: string; primary: string; primaryLight: string; dark: string; cream: string; muted: string }) {
  const [wishes, setWishes] = useState<Wish[]>([])
  const [loading, setLoading] = useState(true)
  const [rsvpCounts, setRsvpCounts] = useState<{ yes: number; no: number }>({ yes: 0, no: 0 })
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [page, setPage] = useState(0)
  const PER_PAGE = 3
  const [lightbox, setLightbox] = useState<{ media: WishMedia[]; index: number } | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      const { data } = await supabase.from('wishes').select('*').eq('couple_id', coupleId).eq('approved', true).order('created_at', { ascending: false })
      if (active && data) setWishes(data as Wish[])
      setLoading(false)
    }
    load()
    const channel = supabase.channel(`wishes-${coupleId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes', filter: `couple_id=eq.${coupleId}` }, () => load())
      .subscribe()
    return () => { active = false; supabase.removeChannel(channel) }
  }, [coupleId])

  useEffect(() => {
    let active = true
    const loadCounts = async () => {
      const { data } = await supabase.from('rsvps').select('response').eq('couple_id', coupleId)
      if (!active || !data) return
      const yes = data.filter((r: any) => r.response === 'yes').length
      const no = data.filter((r: any) => r.response === 'no').length
      setRsvpCounts({ yes, no })
    }
    loadCounts()
    return () => { active = false }
  }, [coupleId])

  const submit = async () => {
    if (!name.trim() || !message.trim()) { setError('Please add your name and a message.'); return }
    setSubmitting(true); setError('')
    try {
      const media: WishMedia[] = []
      for (const f of files) {
        const { url, isVideo } = await uploadWishMedia(f, coupleId)
        media.push({ url, type: isVideo ? 'video' : 'photo' })
      }
      const { error: insertError } = await supabase.from('wishes').insert([{ couple_id: coupleId, guest_name: name.trim(), message: message.trim(), media }])
      if (insertError) throw insertError
      setName(''); setMessage(''); setFiles([]); setDone(true)
    } catch { setError('Something went wrong — please try again.') } finally { setSubmitting(false) }
  }

  const underlineInput: React.CSSProperties = {
    width: '100%', padding: '10px 2px', border: 'none', borderBottom: `1.5px solid ${primaryLight}`,
    background: 'transparent', color: dark, fontSize: 13.5, outline: 'none', marginBottom: 16,
    boxSizing: 'border-box', fontFamily: "'Inter',sans-serif",
  }

  return (
    <div style={{ background: cream, borderRadius: 20, padding: '22px 18px', border: `1px solid ${primaryLight}` }}>
      <div style={{ textAlign: 'center', fontSize: 12, color: muted, marginBottom: 14 }}>
        {wishes.length} {wishes.length === 1 ? 'Comment' : 'Comments'}
      </div>
      {(rsvpCounts.yes > 0 || rsvpCounts.no > 0) && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 20 }}>
          <div style={{ background: dark, color: '#fff', borderRadius: 12, padding: '10px 18px', textAlign: 'center', minWidth: 90 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{rsvpCounts.yes}</div>
            <div style={{ fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.8, marginTop: 2 }}>I'll Be There</div>
          </div>
          <div style={{ background: `${dark}bb`, color: '#fff', borderRadius: 12, padding: '10px 18px', textAlign: 'center', minWidth: 90 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{rsvpCounts.no}</div>
            <div style={{ fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.8, marginTop: 2 }}>Can't Come</div>
          </div>
        </div>
      )}

      {done ? (
        <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: dark }}>Thank you for your wish!</div>
          <div style={{ fontSize: 12, color: muted, marginTop: 4 }}>It's now on the wall below.</div>
          <button onClick={() => setDone(false)} style={{ marginTop: 12, padding: '8px 18px', borderRadius: 100, border: 'none', cursor: 'pointer', background: `${primary}1a`, color: dark, fontSize: 12, fontWeight: 700 }}>Leave another wish</button>
        </div>
      ) : (
        <div style={{ marginBottom: 20 }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Name" style={underlineInput} />
          <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Type your wishes" rows={3} style={{ ...underlineInput, resize: 'vertical' }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: muted, padding: '9px 2px', cursor: 'pointer', marginBottom: files.length ? 8 : 16, borderBottom: `1.5px dashed ${primaryLight}` }}>
            📷 {files.length ? `${files.length} file${files.length > 1 ? 's' : ''} selected — add more` : 'Add photos or a video (optional)'}
            <input type="file" accept="image/*,video/*" multiple onChange={e => setFiles(prev => [...prev, ...Array.from(e.target.files || [])].slice(0, 6))} style={{ display: 'none' }} />
          </label>
          {files.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {files.map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: dark, background: `${primary}1a`, borderRadius: 100, padding: '4px 9px' }}>
                  {f.name.length > 16 ? f.name.slice(0, 14) + '…' : f.name}
                  <span onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} style={{ cursor: 'pointer', fontWeight: 700 }}>×</span>
                </div>
              ))}
            </div>
          )}
          {error && <div style={{ fontSize: 11.5, color: primary, marginBottom: 10 }}>{error}</div>}
          <button onClick={submit} disabled={submitting} style={{ padding: '10px 26px', borderRadius: 10, border: 'none', cursor: 'pointer', background: dark, color: '#fff', fontWeight: 700, fontSize: 13, fontFamily: "'Inter',sans-serif", opacity: submitting ? 0.6 : 1 }}>{submitting ? 'Sending...' : 'Submit'}</button>
        </div>
      )}

      {loading ? (
        <div style={{ fontSize: 12, color: muted, textAlign: 'center' }}>Loading wishes...</div>
      ) : wishes.length === 0 ? (
        <div style={{ fontSize: 12, color: muted, textAlign: 'center' }}>Be the first to leave a wish!</div>
      ) : (
        <div style={{ borderTop: `1px solid ${primaryLight}`, paddingTop: 6 }}>
          {wishes.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).map((w, i, arr) => {
            const mediaList = getWishMedia(w)
            return (
              <div key={w.id} style={{ padding: '16px 0', borderBottom: i < arr.length - 1 ? `1px solid ${primaryLight}` : 'none', textAlign: 'left' }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: dark, marginBottom: 5 }}>{w.guest_name}</div>
                <div style={{ fontSize: 13, color: dark, opacity: 0.8, lineHeight: 1.7, marginBottom: mediaList.length ? 10 : 6, whiteSpace: 'pre-wrap' }}>{w.message}</div>
                <WishMediaGrid media={mediaList} onOpen={idx => setLightbox({ media: mediaList, index: idx })} />
                <div style={{ fontSize: 10.5, color: muted, marginTop: 4 }}>{new Date(w.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
              </div>
            )
          })}
          {wishes.length > PER_PAGE && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${primaryLight}`, flexWrap: 'wrap' }}>
              <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} style={{ background: 'transparent', border: 'none', cursor: page === 0 ? 'default' : 'pointer', fontSize: 12, fontWeight: 700, color: primary, opacity: page === 0 ? 0.35 : 1 }}>← Previous</button>
              {Array.from({ length: Math.ceil(wishes.length / PER_PAGE) }).map((_, i) => (
                <button key={i} onClick={() => setPage(i)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: i === page ? 800 : 600, color: i === page ? dark : primary, textDecoration: i === page ? 'underline' : 'none', padding: '2px 4px' }}>{i + 1}</button>
              ))}
              <button onClick={() => setPage(p => (p + 1) * PER_PAGE < wishes.length ? p + 1 : p)} disabled={(page + 1) * PER_PAGE >= wishes.length} style={{ background: 'transparent', border: 'none', cursor: (page + 1) * PER_PAGE >= wishes.length ? 'default' : 'pointer', fontSize: 12, fontWeight: 700, color: primary, opacity: (page + 1) * PER_PAGE >= wishes.length ? 0.35 : 1 }}>Next →</button>
            </div>
          )}
        </div>
      )}
      {lightbox && <WishLightbox media={lightbox.media} index={lightbox.index} onIndex={i => setLightbox(l => l && { ...l, index: i })} onClose={() => setLightbox(null)} />}
    </div>
  )
}

// ── Card + section styles, matching the Floral Romance layout pattern:
// each section is its own white rounded card in a vertical stack, with a
// small corner leaf accent (instead of Floral Romance's lotus). ──
const cardStyle = (): React.CSSProperties => ({ background: "#fff", margin: "0 16px 16px", borderRadius: 22, padding: "1.8rem", boxShadow: "0 2px 20px rgba(45,61,40,0.06)", position: "relative", overflow: "hidden" })
const pretitleStyle = (color: string): React.CSSProperties => ({ fontSize: 9, letterSpacing: "0.4em", textTransform: "uppercase", color, textAlign: "center", marginBottom: 6, fontWeight: 700 })
const titleStyle = (dark: string): React.CSSProperties => ({ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.5rem", color: dark, textAlign: "center", marginBottom: 20 })

// ── Continuous petal + leaf shower (krishal-jayakshi- only, see the slug
// gate in EternalBloomInner). A fixed-position overlay of small botanical
// shapes that keep drifting down from the top of the screen, slowly, for
// as long as the invitation stays open (each span loops forever on its
// own delay/duration, so the shower never visibly stops or restarts). ──
function Leaf({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size * 1.5} viewBox="0 0 16 24" fill="none">
      <path d="M8 1C2 5 1 13 8 23C15 13 14 5 8 1Z" fill={color} />
      <path d="M8 5V20" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
    </svg>
  )
}
function PetalShower({ primary, primaryLight, imageUrl, emojis }: { primary: string; primaryLight: string; imageUrl?: string; emojis?: string[] }) {
  const items: { left: string; size: number; delay: number; dur: number; lite: boolean; kind: "flower" | "leaf" }[] = [
    { left: "2%", size: 15, delay: 0, dur: 16, lite: false, kind: "flower" },
    { left: "10%", size: 11, delay: 2.5, dur: 19, lite: true, kind: "leaf" },
    { left: "18%", size: 17, delay: 0.8, dur: 17, lite: false, kind: "flower" },
    { left: "27%", size: 10, delay: 4.5, dur: 21, lite: true, kind: "leaf" },
    { left: "36%", size: 14, delay: 1.6, dur: 15, lite: false, kind: "flower" },
    { left: "45%", size: 11, delay: 6.0, dur: 20, lite: true, kind: "leaf" },
    { left: "53%", size: 16, delay: 3.2, dur: 18, lite: false, kind: "flower" },
    { left: "61%", size: 10, delay: 1.1, dur: 19, lite: true, kind: "leaf" },
    { left: "69%", size: 15, delay: 5.0, dur: 16, lite: false, kind: "flower" },
    { left: "77%", size: 11, delay: 2.8, dur: 22, lite: true, kind: "leaf" },
    { left: "85%", size: 17, delay: 0.4, dur: 17, lite: false, kind: "flower" },
    { left: "93%", size: 10, delay: 4.0, dur: 20, lite: true, kind: "leaf" },
  ]
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 90, overflow: "hidden" }}>
      {items.map((p, i) => (
        <span key={i} className="eb-petal" style={{ left: p.left, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }}>
          {emojis ? (
            <span style={{ fontSize: p.size * 1.4, opacity: p.lite ? 0.6 : 0.9, display: "block" }}>{emojis[i % emojis.length]}</span>
          ) : imageUrl ? (
            // shashini-kavishka- only: her own uploaded gold lotus image,
            // falling instead of the generic flower/leaf shapes — sized up
            // a little bigger than those since it's a more detailed image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" style={{ width: p.size * 1.8, height: "auto", display: "block", opacity: p.lite ? 0.6 : 0.85 }} />
          ) : p.kind === "leaf" ? (
            <Leaf size={p.size} color={p.lite ? primaryLight : primary} />
          ) : (
            <svg width={p.size} height={p.size} viewBox="0 0 24 24" fill="none">
              <g fill={p.lite ? primaryLight : primary}>
                <ellipse cx="12" cy="6" rx="3.2" ry="4.6" />
                <ellipse cx="12" cy="18" rx="3.2" ry="4.6" />
                <ellipse cx="6" cy="12" rx="4.6" ry="3.2" />
                <ellipse cx="18" cy="12" rx="4.6" ry="3.2" />
              </g>
            </svg>
          )}
        </span>
      ))}
    </div>
  )
}

export default function EternalBloomTemplate({ couple }: { couple: Couple }) {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#f8f6ee" }} />}>
      <EternalBloomInner couple={couple} />
    </Suspense>
  )
}

function EternalBloomInner({ couple }: { couple: Couple }) {
  const searchParams = useSearchParams()
  const guestName = searchParams?.get('name') || ''
  const introEnabled = (couple as any).show_guest_intro !== false
  const [showIntro, setShowIntro] = useState(!!guestName && introEnabled)
  const [opened, setOpened] = useState(false)
  // sandamini-chanaka- gallery is a full-width auto-advancing slideshow
  // (swipeable by hand too) instead of the masonry grid — see below.
  const [slideIdx, setSlideIdx] = useState(0)
  // One-offs, each gated to a single invitation's slug — every other link
  // on this template keeps its current behavior untouched:
  // · malshani-isuru- gets extra top spacing on the cover (see below).
  // · krishal-jayakshi- gets a continuous, slow shower of falling petals
  //   and leaves across the screen for as long as the invitation stays open.
  const slug = String((couple as any).slug || '').trim().toLowerCase().replace(/-+$/, '')
  const isMalshaniIsuru = slug === 'malshani-isuru'
  const isKrishalJayakshi = slug === 'krishal-jayakshi'
  // anjana-nipuni- gets the same Homecoming-matching deep-red palette as
  // krishal-jayakshi (reusing that exact reference color), plus a clearer,
  // bolder cover name font — the thin cursive script wasn't reading well
  // for this couple's names over their cover photo.
  const isAnjanaNipuni = slug === 'anjana-nipuni'
  // A second, separate couple (their names just happen to be the same two
  // names in reversed order) — gets the same clearer bold cover name font
  // as anjana-nipuni, but keeps this template's default sage/moss colors
  // (no red-theme match was requested for this couple).
  const isNipuniAnjana = slug === 'nipuni-anjana'
  // dilki-kasun- also gets the clearer bold serif cover name font instead
  // of the thin cursive script, at a slightly smaller size than the other
  // clear-font couples (their names read a bit large at full size since
  // the bold serif sits visually bigger than the cursive script did).
  const isDilkiKasun = slug === 'dilki-kasun'
  // vinuri-akalanka- also gets the clearer bold serif cover name font, at
  // the same slightly-smaller size as dilki-kasun, plus the whole cover
  // name block nudged down a bit for better placement over their photo.
  const isVinuriAkalanka = slug === 'vinuri-akalanka'
  // sandamini-chanaka- also gets the clearer bold serif cover name font,
  // at the same slightly-smaller size as dilki-kasun/vinuri-akalanka, plus
  // the whole cover name block nudged down a bit for better placement.
  const isSandaminiChanaka = slug === 'sandamini-chanaka'
  // nimanshi-supun- also gets the clearer bold serif cover name font —
  // the thin cursive script wasn't reading well for this couple's names.
  const isNimanshiSupun = slug === 'nimanshi-supun'
  // devinda-kaveesha- wants the invitation to match Homecoming colors —
  // same deep-red palette already built for krishal-jayakshi/anjana-nipuni.
  const isDevindaKaveesha = slug === 'devinda-kaveesha'
  // dilshika-niran- also gets the clearer bold serif cover name font — the
  // thin cursive script wasn't reading well for this couple's names either.
  const isDilshikaNiran = slug === 'dilshika-niran'
  // shethi-putha- is a baby's birthday invitation, not a wedding — gets its own
  // baby-blue + cream palette, cute fonts, birthday wording, and shows only the
  // child's name ("Shethi"). Every other link on this template is untouched.
  const isShethiPutha = slug === 'shethi-putha'
  const useClearNameFont = isAnjanaNipuni || isNipuniAnjana || isDilkiKasun || isVinuriAkalanka || isSandaminiChanaka || isNimanshiSupun || isDilshikaNiran
  const coverNameScale = isShethiPutha ? 1.15 : isDilkiKasun || isVinuriAkalanka || isSandaminiChanaka || isNimanshiSupun ? 0.82 : 1
  // anjana-nipuni- and nipuni-anjana- want the "Our Families" card in a
  // plain simple sans-serif instead of the decorative serif every other
  // useClearNameFont couple gets there.
  const useSimpleFamilyFont = isAnjanaNipuni || isNipuniAnjana
  // bhagya-thilina- wants the invitation colors to match their Homecoming
  // — same deep-red palette already built for the other red-theme couples.
  const isBhagyaThilina = slug === 'bhagya-thilina'
  const isRedTheme = isKrishalJayakshi || isAnjanaNipuni || isDevindaKaveesha || isBhagyaThilina
  // vinuri-akalanka- wants the whole invitation in the same warm
  // champagne/dusty-rose family as the cover screen, instead of this
  // template's default botanical green — the cover's gold/cream tones
  // never actually come from PRIMARY/DARK, so once the invitation opens
  // and those take over, it had been switching to green underneath.
  const isChampagneTheme = isVinuriAkalanka
  // shashini-kavishka- also wants a gold theme, matching the "gold lotus"
  // treatment already built for her on Sage Lace.
  const isShashiniKavishka = slug === 'shashini-kavishka'
  // sandamini-chanaka- and shashini-kavishka- both want a gold & white
  // theme inside the invitation, instead of this template's default
  // botanical green.
  const isGoldWhiteTheme = isSandaminiChanaka || isShashiniKavishka
  // nimanshi-supun- wants a rose gold theme instead of this template's
  // default botanical green.
  const isRoseGoldTheme = isNimanshiSupun
  const hasThemeOverride = isRedTheme || isChampagneTheme || isGoldWhiteTheme || isRoseGoldTheme || isShethiPutha
  // Tracks whether the cover photo (couple's own upload, or the bundled
  // default stock photo as a fallback) actually loaded. If BOTH fail — e.g.
  // the static default asset is missing from this deployment — we stop
  // retrying and switch to a decorative gradient instead of leaving a flat,
  // empty dark rectangle behind the text (which is what guests were seeing).
  const [coverPhotoOk, setCoverPhotoOk] = useState(true)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ts = useTextStyles(couple)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  // krishal-jayakshi- only: a deep-red palette requested to match their
  // Homecoming colors, overriding this template's default sage/moss theme
  // (and any custom colors set on the dashboard) for this invitation alone.
  const PRIMARY = isShethiPutha ? "#3f78bd" : isRedTheme ? "#9c2b2b" : isChampagneTheme ? "#b0895f" : isGoldWhiteTheme ? "#bb8f2e" : isRoseGoldTheme ? "#b76e79" : (couple.custom_colors?.primary || DEFAULT_PALETTE.primary)
  const PRIMARY_LIGHT = isShethiPutha ? "#b9d3f0" : isRedTheme ? "#dba89f" : isChampagneTheme ? "#e6cda4" : isGoldWhiteTheme ? "#ead9a8" : isRoseGoldTheme ? "#ecc9c6" : (couple.custom_colors?.primaryLight || DEFAULT_PALETTE.primaryLight)
  const DARK = isShethiPutha ? "#25395e" : isRedTheme ? "#3a1414" : isChampagneTheme ? "#3e2f22" : isGoldWhiteTheme ? "#3a2f1a" : isRoseGoldTheme ? "#5c3a3d" : (couple.custom_colors?.dark || DEFAULT_PALETTE.dark)
  const CREAM = isShethiPutha ? "#fbf8f0" : isRedTheme ? "#faf3ec" : isChampagneTheme ? "#faf5ec" : isGoldWhiteTheme ? "#fffdf8" : isRoseGoldTheme ? "#fff8f6" : (couple.custom_colors?.cream || DEFAULT_PALETTE.cream)
  const MUTED = isShethiPutha ? "#6b82a6" : isRedTheme ? "#9a7a74" : isChampagneTheme ? "#a4876c" : isGoldWhiteTheme ? "#a8906a" : isRoseGoldTheme ? "#ab8782" : DEFAULT_PALETTE.muted

  // Priority: an explicit cover_video_url from the admin always wins. If
  // that's empty, only fall back to the default demo video when the couple
  // hasn't uploaded their own photo yet — once they add a real couple photo
  // (via the dashboard), that photo becomes the intro instead of the stock
  // video quietly overriding it.
  const hasCustomPhoto = !!couple.couple_photo
  const explicitCoverVideo = (couple as any).cover_video_url || ''
  const coverVideoUrl = explicitCoverVideo || (hasCustomPhoto ? '' : DEFAULT_COVER_VIDEO)
  const songUrl = couple.song_url || DEFAULT_SONG_URL

  useEffect(() => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = ""; audioRef.current = null }
    const audio = new Audio(songUrl)
    audio.loop = true; audio.volume = 0.6; audioRef.current = audio
    return () => { audio.pause(); audio.src = "" }
  }, [songUrl])

  const [videoPlaying, setVideoPlaying] = useState(false)
  const videoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const userStartedRef = useRef(false)

  const handleOpen = () => {
    // Start audio immediately, inside this click handler — this is a real
    // user gesture, so browsers (including strict mobile ones) will allow
    // it. Waiting until the video-preview timer fires would lose that
    // gesture context and silently block playback.
    audioRef.current?.play().catch(() => {})
    userStartedRef.current = true

    if (coverVideoUrl) {
      // Play the cover video all the way through — the invitation only
      // opens once the clip's own `ended` event fires (see the video's
      // onEnded below). A generous safety timeout is still kept as a
      // fallback in case a video fails to fire `ended` (e.g. a stream
      // that never resolves its duration), so a guest is never stuck
      // looking at a frozen cover forever.
      setVideoPlaying(true)
      videoRef.current?.play().catch(() => { setVideoPlaying(false); handleVideoEnded() })
      videoTimerRef.current = setTimeout(handleVideoEnded, 30000)
    } else {
      handleVideoEnded()
    }
  }

  const handleVideoEnded = () => {
    if (videoTimerRef.current) { clearTimeout(videoTimerRef.current); videoTimerRef.current = null }
    setOpened(true)
    audioRef.current?.play().catch(() => {})
  }

  const EVENT_META: Record<'engagement' | 'wedding' | 'homecoming', { label: string; icon: string }> = {
    engagement: { label: 'Engagement', icon: '💍' }, wedding: { label: 'Wedding Ceremony', icon: '👰' }, homecoming: { label: 'Homecoming', icon: '🏡' },
  }
  type RenderableEvent = { key: 'engagement' | 'wedding' | 'homecoming'; label: string; icon: string; enabled: boolean; venue: string; venue_address: string; date: string; maps_url: string; show_ordinal_date: boolean }
  const hasNewEvents = couple.events && Object.keys(couple.events).length > 0
  // Respects the admin's chosen display order (couple.events_order) when
  // set — e.g. showing Wedding before Engagement — falling back to the
  // default engagement → wedding → homecoming order otherwise.
  const eventKeyOrder: ('engagement' | 'wedding' | 'homecoming')[] =
    Array.isArray((couple as any).events_order) && (couple as any).events_order.length === 3
      ? (couple as any).events_order
      : ['engagement', 'wedding', 'homecoming']
  const eventsList: RenderableEvent[] = hasNewEvents
    ? eventKeyOrder.map((key): RenderableEvent => {
        const e = couple.events![key]
        const customLabel = (e as any)?.label
        return { key, ...EVENT_META[key], label: (customLabel && customLabel.trim()) || EVENT_META[key].label, enabled: e?.enabled ?? false, venue: e?.venue ?? '', venue_address: e?.venue_address ?? '', date: e?.date ?? '', maps_url: e?.maps_url ?? '', show_ordinal_date: (e as any)?.show_ordinal_date ?? false }
      }).filter(e => e.enabled && e.date.length > 0)
    : (couple.wedding_date ? [{ key: 'wedding', ...EVENT_META.wedding, enabled: true, venue: couple.venue || '', venue_address: couple.venue_address || '', date: couple.wedding_date, maps_url: couple.maps_url || '', show_ordinal_date: false }] : [])

  // shethi-putha-: the event card reads "Birthday Party" with a cake icon.
  const shownEvents = isShethiPutha ? eventsList.map(e => ({ ...e, label: 'Birthday Party', icon: '🎂' })) : eventsList

  const sv = {
    gallery: couple.section_visibility?.gallery ?? true, countdown: couple.section_visibility?.countdown ?? true,
    timeline: couple.section_visibility?.timeline ?? true, seat_finder: couple.section_visibility?.seat_finder ?? true,
    music: couple.section_visibility?.music ?? true, thank_you: couple.section_visibility?.thank_you ?? true,
  }

  const W = {
    bride: couple.bride, groom: couple.groom, brideFamilyName: couple.bride_family || '', groomFamilyName: couple.groom_family || '',
    date: couple.wedding_date, couplePhoto: couple.couple_photo || DEFAULT_PHOTO,
    bridePhoto: (couple as any).bride_photo || couple.couple_photo || DEFAULT_PHOTO,
    groomPhoto: (couple as any).groom_photo || couple.couple_photo || DEFAULT_PHOTO,
    song: couple.song_title || DEFAULT_SONG_TITLE, artist: couple.song_artist || DEFAULT_SONG_ARTIST,
    timeline: couple.timeline || [], seats: couple.seats || {}, gallery: couple.gallery || [],
  }
  // shethi-putha- helpers: child's name only, cute fonts, blue hero tint.
  const displayBride = isShethiPutha ? 'Shethi' : W.bride
  const NAME_FONT_CUTE = "'Pacifico',cursive"
  const BODY_FONT = isShethiPutha ? "'Fredoka',sans-serif" : "'Cormorant Garamond',serif"
  const HERO_TINT = isShethiPutha ? "35,56,95" : "45,61,40"
  const titleX = (dark: string): React.CSSProperties => isShethiPutha
    ? { ...titleStyle(dark), fontFamily: "'Fredoka',sans-serif", fontStyle: "normal", fontWeight: 600, fontSize: "1.6rem" }
    : titleStyle(dark)

  useEffect(() => {
    if (!isSandaminiChanaka || W.gallery.length <= 1) return
    const id = setInterval(() => setSlideIdx(i => (i + 1) % W.gallery.length), 5000)
    return () => clearInterval(id)
  }, [isSandaminiChanaka, W.gallery.length])
  const slideCount = W.gallery.length
  const nextSlide = () => setSlideIdx(i => (i + 1) % Math.max(slideCount, 1))
  const prevSlide = () => setSlideIdx(i => (i - 1 + slideCount) % Math.max(slideCount, 1))

  const flexContacts: { name: string; phone: string }[] = Array.isArray((couple as any).contacts) ? (couple as any).contacts.filter((c: any) => c?.phone).map((c: any) => ({ name: c.name || '', phone: c.phone })) : []
  const contactList: { name: string; phone: string }[] = flexContacts.length > 0
    ? flexContacts
    : [
        ...(couple.groom && (couple as any).groom_phone ? [{ name: couple.groom, phone: (couple as any).groom_phone }] : []),
        ...(couple.bride && (couple as any).bride_phone ? [{ name: couple.bride, phone: (couple as any).bride_phone }] : []),
      ]

  const TINT_SAGE = isShethiPutha ? "#e7f0fb" : isRedTheme ? "#f6e4e0" : isChampagneTheme ? "#f4e8d8" : isGoldWhiteTheme ? "#f8f0dc" : isRoseGoldTheme ? "#f9e6e4" : "#eef2e6"

  return (
    <div style={{ fontFamily: "'Inter',sans-serif", minHeight: "100vh", background: CREAM }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Great+Vibes&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Pacifico&family=Fredoka:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        @keyframes spin { from{transform:rotate(0deg);} to{transform:rotate(360deg);} }
        input::placeholder { color: #b5c2ac; }
        .eb-petal {
          position: absolute; top: -28px; opacity: 0; display: block;
          animation-name: eb-fall; animation-timing-function: linear; animation-iteration-count: infinite;
        }
        @keyframes eb-fall {
          0% { transform: translateY(-28px) translateX(0) rotate(0deg); opacity: 0; }
          6% { opacity: 0.85; }
          94% { opacity: 0.7; }
          100% { transform: translateY(112vh) translateX(32px) rotate(280deg); opacity: 0; }
        }
      `}</style>

      {isKrishalJayakshi && opened && <PetalShower primary={PRIMARY} primaryLight={PRIMARY_LIGHT} />}
      {isShethiPutha && opened && <PetalShower primary={PRIMARY} primaryLight={PRIMARY_LIGHT} emojis={["⭐", "✨", "🎈", "🎀"]} />}
      {isShashiniKavishka && opened && <PetalShower primary={PRIMARY} primaryLight={PRIMARY_LIGHT} imageUrl="/shashini-kavishka-lotus.png" />}

      <AnimatePresence>
        {showIntro && guestName && (
          <GuestIntroScreen guestName={guestName} onDone={() => setShowIntro(false)} primary={PRIMARY} primaryLight={PRIMARY_LIGHT} dark={DARK} cream={CREAM} midTint={TINT_SAGE} icon={isShethiPutha ? "🎈" : undefined} tagline={isShethiPutha ? "Let's Celebrate" : undefined} />
        )}
      </AnimatePresence>

      <div style={{ maxWidth: 480, margin: "0 auto", background: CREAM, boxShadow: "0 0 80px rgba(0,0,0,0.06)", position: "relative" }}>

        {/* ══ COVER ══ */}
        <AnimatePresence>
          {!opened && (
            <motion.div key="cover" exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.5 }}
              style={{ minHeight: "100vh", display: "flex", alignItems: "flex-start", justifyContent: "center", position: "relative", overflow: "hidden", background: DARK, paddingTop: isShethiPutha ? "9vh" : isMalshaniIsuru ? "35vh" : (isVinuriAkalanka || isSandaminiChanaka) ? "27vh" : "21vh" }}>

              {coverPhotoOk ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={W.couplePhoto} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%", zIndex: 1 }}
                  onError={e => {
                    const img = e.currentTarget as HTMLImageElement
                    if (img.src.endsWith(DEFAULT_PHOTO)) { setCoverPhotoOk(false); return }
                    img.src = DEFAULT_PHOTO
                  }} />
              ) : (
                // Neither the couple's photo nor the bundled default photo
                // could load — a decorative gradient so the cover never
                // shows as a flat, empty block behind the text.
                <>
                  <div style={{ position: "absolute", inset: 0, zIndex: 1, background: `radial-gradient(ellipse 90% 70% at 50% 20%, ${PRIMARY} 0%, ${DARK} 70%)` }} />
                  <div style={{ position: "absolute", inset: 0, zIndex: 1, backgroundImage: `radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)`, backgroundSize: "28px 28px" }} />
                </>
              )}
              {coverVideoUrl && (
                // No `autoPlay` here on purpose — it used to start decoding
                // and playing the instant the cover mounted, so the video
                // would silently fade in over the photo before the guest
                // ever tapped anything. Now it stays paused (and invisible,
                // via opacity 0) until handleOpen() calls videoRef.play()
                // inside the button's own click handler — a real user
                // gesture — so playback only ever starts once "Open
                // Invitation" is tapped. No `loop` either — it plays once,
                // start to finish, and `onEnded` is what opens the
                // invitation (see handleVideoEnded).
                <video ref={videoRef} muted playsInline preload="auto"
                  onPlaying={e => { e.currentTarget.style.opacity = "1" }}
                  onEnded={handleVideoEnded}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 2, opacity: 0, transition: "opacity 0.4s ease" }}>
                  <source src={coverVideoUrl} type="video/mp4" />
                </video>
              )}
              {/* Reshaped so the top band (behind the eyebrow + names, now
                  moved up to clear the couple's photo below) stays dark
                  enough to read, the middle band stays light so the actual
                  photo of the couple is still clearly visible, and it
                  darkens again near the bottom for the button. */}
              <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, rgba(20,16,8,0.58) 0%, rgba(20,16,8,0.4) 20%, rgba(20,16,8,0.14) 40%, rgba(20,16,8,0.12) 65%, rgba(20,16,8,0.5) 85%, rgba(20,16,8,0.75) 100%)`, zIndex: 3 }} />

              {/* dilshika-niran- only: the same Bible verse at the very top of the
                  cover (the screen before "Open Invitation"), above the names. */}
              {isDilshikaNiran && (
                <div style={{ position: "absolute", top: "6vh", left: 0, right: 0, padding: "0 1.5rem", textAlign: "center", zIndex: 10 }}>
                  <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontWeight: 600, fontSize: "1.3rem", lineHeight: 1.3, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.7)" }}>My Beloved Is Mine, And I&apos;m His</div>
                  <div style={{ marginTop: 6, fontSize: 10, letterSpacing: "0.3em", textTransform: "uppercase", color: "rgba(255,255,255,0.92)", textShadow: "0 2px 8px rgba(0,0,0,0.7)" }}>Song of Solomon 2:16</div>
                </div>
              )}

              <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}
                style={{ textAlign: "center", width: "86%", maxWidth: 340, position: "relative", zIndex: 10, padding: "0 1rem" }}>

                <div style={{ ...ts('subtitle'), fontSize: 10, letterSpacing: "0.35em", textTransform: "uppercase", color: "rgba(255,255,255,0.9)", marginBottom: isMalshaniIsuru ? "1.6rem" : "0.9rem", textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>{isShethiPutha ? "Birthday Invitation" : ((couple as any).cover_badge_text || "Wedding Invitation")}</div>
                <div style={{ ...ts('bride_name'), fontFamily: isShethiPutha ? NAME_FONT_CUTE : useClearNameFont ? "'Cormorant Garamond',serif" : "'Great Vibes',cursive", fontWeight: isShethiPutha ? 400 : useClearNameFont ? 700 : 400, fontStyle: isShethiPutha ? "normal" : useClearNameFont ? "italic" : "normal", fontSize: coupleNameFontSize(W.bride, coverNameScale), color: "#fff", lineHeight: isMalshaniIsuru ? 1.15 : 1, textShadow: "0 2px 6px rgba(0,0,0,0.9), 0 4px 20px rgba(0,0,0,0.6)", maxWidth: "100%", overflowWrap: "break-word", wordBreak: "break-word" }}>{displayBride}</div>
                {isShethiPutha ? (<div style={{ marginTop: 10, fontSize: "1.5rem", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>🎈 🎂 🎈</div>) : (<>
                <div style={{ margin: isMalshaniIsuru ? "22px 0" : "8px 0", display: "flex", alignItems: "center", justifyContent: "center", gap: isMalshaniIsuru ? 14 : 10 }}>
                  <div style={{ height: 1, width: isMalshaniIsuru ? 52 : 40, background: "rgba(255,255,255,0.6)" }} />
                  <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#f0d488" }} />
                  <div style={{ height: 1, width: isMalshaniIsuru ? 52 : 40, background: "rgba(255,255,255,0.6)" }} />
                </div>
                <div style={{ ...ts('groom_name'), fontFamily: isShethiPutha ? NAME_FONT_CUTE : useClearNameFont ? "'Cormorant Garamond',serif" : "'Great Vibes',cursive", fontWeight: isShethiPutha ? 400 : useClearNameFont ? 700 : 400, fontStyle: isShethiPutha ? "normal" : useClearNameFont ? "italic" : "normal", fontSize: coupleNameFontSize(W.groom, coverNameScale), color: "#fff", lineHeight: isMalshaniIsuru ? 1.15 : 1, textShadow: "0 2px 6px rgba(0,0,0,0.9), 0 4px 20px rgba(0,0,0,0.6)", maxWidth: "100%", overflowWrap: "break-word", wordBreak: "break-word", marginTop: isMalshaniIsuru ? 8 : 0 }}>{W.groom}</div>
                </>)}

                {guestName && (
                  <>
                    <div style={{ fontSize: 11, letterSpacing: "0.25em", textTransform: "uppercase", color: "#fff", margin: "1.3rem 0 0.35rem", fontWeight: 700, textShadow: "0 2px 6px rgba(0,0,0,0.9), 0 4px 14px rgba(0,0,0,0.7)" }}>Dear</div>
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontSize: "1.4rem", color: "#fff", marginBottom: "1.3rem", textShadow: "0 2px 6px rgba(0,0,0,0.9), 0 4px 16px rgba(0,0,0,0.6)", fontWeight: 600 }}>{guestName}</div>
                  </>
                )}
              </motion.div>

              {/* Button now anchored near the bottom of the cover, over the
                  path/ground area of the photo, well clear of the names
                  block pinned up top — instead of sitting right under the
                  names. */}
              <div style={{ position: "absolute", left: 0, right: 0, bottom: "25%", textAlign: "center", zIndex: 10, padding: "0 1rem" }}>
                <button onClick={handleOpen} disabled={videoPlaying} style={{
                  display: "inline-flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.95)", color: "#1a1408",
                  border: "none", borderRadius: 100, padding: "14px 30px", fontSize: 11, letterSpacing: "0.28em", textTransform: "uppercase",
                  cursor: videoPlaying ? "default" : "pointer", fontFamily: "'Inter',sans-serif", fontWeight: 700, boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                  opacity: videoPlaying ? 0.7 : 1, transition: "opacity 0.2s",
                }}>
                  {videoPlaying ? "Playing..." : "Open Invitation →"}
                </button>
                {!videoPlaying && (
                  <div style={{ fontSize: 9, color: "rgba(255,255,255,0.85)", marginTop: 14, letterSpacing: "0.05em", textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>🎵 Tap to begin — with music</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══ INVITATION ══ */}
        {opened && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>

            {/* Hero */}
            <div style={{ position: "relative", height: 560, overflow: "hidden" }}>
              {coverVideoUrl ? (
                <video ref={videoRef} autoPlay loop muted playsInline preload="auto" poster={W.couplePhoto} style={{ width: "100%", height: "100%", objectFit: "cover" }}>
                  <source src={coverVideoUrl} type="video/mp4" />
                </video>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={W.couplePhoto} alt={`${W.bride} and ${W.groom}`} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%" }}
                  onError={e => { (e.currentTarget as HTMLImageElement).src = DEFAULT_PHOTO }} />
              )}
              <div style={{ position: "absolute", inset: 0, // dilshika-niran- only: a darker scrim behind the names/eyebrow so the white text
                // is readable (the default cream fade made it vanish over the white dress/flowers).
                background: isDilshikaNiran ? `linear-gradient(to top,${CREAM} 0%,rgba(24,30,20,0.62) 15%,rgba(24,30,20,0.55) 34%,rgba(${HERO_TINT},0.1) 62%,rgba(${HERO_TINT},0.3) 100%)` : `linear-gradient(to top,${CREAM} 0%,rgba(${HERO_TINT},0.15) 60%,rgba(${HERO_TINT},0.4) 100%)` }} />
              {/* dilshika-niran- only: a Bible verse at the top of the hero photo,
                  over the church/sky area. A soft dark fade behind it keeps the
                  white text readable against the bright sky. */}
              {isDilshikaNiran && (
                <>
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 130, background: "linear-gradient(to bottom, rgba(30,24,16,0.45) 0%, transparent 100%)", pointerEvents: "none" }} />
                  <div style={{ position: "absolute", top: 26, left: 0, right: 0, padding: "0 1.5rem", textAlign: "center", zIndex: 5 }}>
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontWeight: 600, fontSize: "1.35rem", lineHeight: 1.3, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.55)" }}>My Beloved Is Mine, And I&apos;m His</div>
                    <div style={{ marginTop: 6, fontSize: 10, letterSpacing: "0.3em", textTransform: "uppercase", color: "rgba(255,255,255,0.92)", textShadow: "0 2px 8px rgba(0,0,0,0.55)" }}>Song of Solomon 2:16</div>
                  </div>
                </>
              )}
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "2rem 1.5rem", textAlign: "center", zIndex: 5 }}>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                  <div style={{ fontSize: 9, letterSpacing: "0.5em", textTransform: "uppercase", color: isDilshikaNiran ? "#fff" : "rgba(255,255,255,0.7)", fontWeight: isDilshikaNiran ? 600 : undefined, textShadow: isDilshikaNiran ? "0 2px 8px rgba(0,0,0,0.7)" : undefined, marginBottom: "0.8rem" }}>{isShethiPutha ? "Come celebrate with us" : ((couple as any).together_with_text || "Together with their families")}</div>
                  <div style={{ fontFamily: isShethiPutha ? NAME_FONT_CUTE : useClearNameFont ? "'Cormorant Garamond',serif" : "'Great Vibes',cursive", fontWeight: isShethiPutha ? 400 : useClearNameFont ? 700 : 400, fontStyle: isShethiPutha ? "normal" : useClearNameFont ? "italic" : "normal", fontSize: isShethiPutha ? "clamp(2.8rem,10vw,3.8rem)" : combinedNameFontSize(W.bride, W.groom), color: "#fff", lineHeight: 1, textShadow: isDilshikaNiran ? "0 2px 6px rgba(0,0,0,0.75), 0 4px 20px rgba(0,0,0,0.5)" : "0 2px 20px rgba(45,61,40,0.3)" }}>
                    {isShethiPutha ? <span style={ts('bride_name')}>{displayBride}</span> : <><span style={ts('bride_name')}>{W.bride}</span><span style={{ color: PRIMARY_LIGHT }}> &amp; </span><span style={ts('groom_name')}>{W.groom}</span></>}
                  </div>
                  {isShethiPutha && <div style={{ marginTop: 10, fontFamily: "'Fredoka',sans-serif", fontSize: 14, letterSpacing: "0.2em", textTransform: "uppercase", color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.4)" }}>🎂 Birthday Party 🎈</div>}
                  <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 14 }}>
                    <a href="#rsvp" style={{ background: `linear-gradient(135deg,${PRIMARY},${PRIMARY_LIGHT})`, color: "#fff", borderRadius: 100, padding: "10px 22px", fontSize: 11, letterSpacing: "0.15em", textDecoration: "none" }}>RSVP</a>
                    <a href={eventsList[0]?.maps_url || couple.maps_url || '#'} target="_blank" rel="noopener noreferrer" style={{ background: isDilshikaNiran ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.15)", backdropFilter: "blur(8px)", color: "#fff", border: "1.5px solid rgba(255,255,255,0.8)", borderRadius: 100, padding: "10px 22px", fontSize: 11, letterSpacing: "0.15em", textDecoration: "none", fontWeight: 600 }}>Location</a>
                  </div>
                </motion.div>
              </div>
            </div>

            <div style={{ background: "#fff", padding: 10, display: "flex", justifyContent: "center", gap: 8, borderBottom: `1px solid ${PRIMARY_LIGHT}` }}>
              {[1, 2, 3].map(i => <div key={i} style={{ width: 4, height: 4, borderRadius: "50%", background: PRIMARY_LIGHT }} />)}
            </div>

            {/* Blessing card */}
            <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
              {/* shashini-kavishka- only: her gold lotus image as a quiet
                  corner accent, matching the gold theme. */}
              {isShashiniKavishka && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/shashini-kavishka-lotus.png" alt="" style={{ position: "absolute", top: -14, right: -14, width: 88, height: "auto", opacity: 0.16, transform: "rotate(12deg)", pointerEvents: "none" }} />
              )}
              <div style={pretitleStyle(PRIMARY)}>With Love</div>
              <div style={{ textAlign: "center", fontSize: 13, color: DARK, lineHeight: 2, fontFamily: BODY_FONT, fontStyle: isShethiPutha ? "normal" : "italic" }}>
                {isShethiPutha ? "Join us for a day filled with balloons, cake, laughter and lots of love as we celebrate our little star's special day!" : (couple as any).family_invitation_text ||
                  "Like a garden that blooms in its season, our love has grown into something beautiful. Join us as we begin this new chapter together."}
              </div>
            </motion.div>

            {/* Family names */}
            {!isShethiPutha && (W.brideFamilyName || W.groomFamilyName) && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>Our Families</div>
                <div style={{ textAlign: "center", padding: 12, background: TINT_SAGE, borderRadius: 12, fontSize: 13, color: DARK, lineHeight: 2, fontFamily: useSimpleFamilyFont ? "'Inter',sans-serif" : useClearNameFont ? "'Playfair Display',serif" : undefined }}>
                  {/* anjana-nipuni- and nipuni-anjana- get a plain, simple
                      sans-serif (Inter — the same font already used for
                      labels throughout this template) instead of any
                      decorative serif/script here — every other
                      useClearNameFont couple is unaffected. */}
                  {W.brideFamilyName && <><strong style={isDilshikaNiran ? { fontFamily: "'Cormorant Garamond',serif", fontSize: "1.2em", fontWeight: 600 } : useSimpleFamilyFont ? { fontWeight: 700 } : useClearNameFont ? { fontSize: "1.4em" } : undefined}>{W.brideFamilyName}</strong><br /></>}
                  {W.brideFamilyName && W.groomFamilyName && <><span style={useSimpleFamilyFont ? { fontFamily: "'Inter',sans-serif", fontWeight: 400, fontStyle: "normal" } : useClearNameFont ? { fontFamily: "'Cormorant Garamond',serif", fontStyle: "italic", fontWeight: 400 } : undefined}>together with</span><br /></>}
                  {W.groomFamilyName && <><strong style={isDilshikaNiran ? { fontFamily: "'Cormorant Garamond',serif", fontSize: "1.2em", fontWeight: 600 } : useSimpleFamilyFont ? { fontWeight: 700 } : useClearNameFont ? { fontSize: "1.4em" } : undefined}>{W.groomFamilyName}</strong><br /></>}
                  <span style={{ color: MUTED, fontFamily: useSimpleFamilyFont ? "'Inter',sans-serif" : useClearNameFont ? "'Cormorant Garamond',serif" : undefined }}>
                    {((couple as any).family_invitation_text || "request the honour of your presence\nto celebrate the marriage of their loving children")
                      .split('\n').map((line: string, i: number, arr: string[]) => <span key={i}>{line}{i < arr.length - 1 && <br />}</span>)}
                  </span>
                </div>
              </motion.div>
            )}

            {/* nimanshi-supun- only: an extra "Church Wedding" location,
                hard-coded since this is a one-off addition on top of
                whatever single venue is already set up for this couple's
                account — not something the events schema (engagement /
                wedding / homecoming) has a slot for. Static text, not
                driven by any date field, since all we were given is the
                time ("Mass - 10.30 AM"), not a full date. */}
            {isNimanshiSupun && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>⛪ Save the Date</div>
                <div style={titleX(DARK)}>Church Wedding</div>
                {[
                  { icon: "🙏", label: "Service", val: "Holy Mass" },
                  { icon: "⏰", label: "Time", val: "10.30 AM" },
                  { icon: "📍", label: "Venue", val: "St. Sebastian's Church", sub: "Moratuwa" },
                ].map(d => (
                  <div key={d.label} style={{ display: "flex", alignItems: "flex-start", gap: 16, padding: "12px 0", borderBottom: `1px solid ${PRIMARY_LIGHT}55` }}>
                    <div style={{ width: 36, height: 36, borderRadius: "50%", background: `${PRIMARY_LIGHT}44`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 16 }}>{d.icon}</div>
                    <div>
                      <div style={{ fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color: MUTED }}>{d.label}</div>
                      <div style={{ fontSize: 15, color: DARK, fontWeight: 700, marginTop: 2 }}>{d.val}</div>
                      {d.sub && <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{d.sub}</div>}
                    </div>
                  </div>
                ))}
                <a href="https://www.google.com/maps/place/St.+Sebastian%E2%80%99s+Church+-+Moratuwa/@6.7783086,79.8797046,17z/data=!4m10!1m2!2m1!1sChurch+Wedding+-+St.Sebastian's+church+Moratuwa!3m6!1s0x3ae24507a8a62171:0xce1f35065e5e5b99!8m2!3d6.7740438!4d79.8831756!15sCi9DaHVyY2ggV2VkZGluZyAtIFN0LlNlYmFzdGlhbidzIGNodXJjaCBNb3JhdHV3YVovIi1jaHVyY2ggd2VkZGluZyBzdCBzZWJhc3RpYW4ncyBjaHVyY2ggbW9yYXR1d2GSAQ9jYXRob2xpY19jaHVyY2iaASNDaFpEU1VoTk1HOW5TMFZKUTBGblNVTlNYM1J1TkZsUkVBReABAPoBBAgAEDQ!16s%2Fg%2F1tgr_c6g?entry=ttu&g_ep=EgoyMDI2MTAyMC4wIKXMDSoASAFQAw%3D%3D"
                  target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: `${PRIMARY_LIGHT}44`, borderRadius: 100, padding: "10px 20px", fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: PRIMARY, marginTop: 16, textDecoration: "none", fontWeight: 700 }}>
                  📍 View Location on Maps
                </a>
              </motion.div>
            )}

            {/* Events */}
            {shownEvents.map(ev => {
              const evDate = new Date(ev.date)
              // Ordinal date ("5th December 2026") is admin-controlled per
              // event via the "Show date as 5th, 22nd..." toggle in the
              // dashboard's event editor (ev.show_ordinal_date). The
              // isNipuniAnjana fallback keeps this couple's date formatted
              // correctly even before that toggle has been switched on for
              // their existing event data.
              const useOrdinalDate = ev.show_ordinal_date || isNipuniAnjana
              const evDateDisplay = useOrdinalDate
                ? `${evDate.getDate()}${ordinalSuffix(evDate.getDate())} ${evDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
                : evDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
              // bhagya-thilina- only: show the weekday too (e.g. "Sunday, 24th January 2027").
              const evDateFull = isBhagyaThilina ? `${evDate.toLocaleDateString('en-GB', { weekday: 'long' })}, ${evDateDisplay}` : evDateDisplay
              const evTimeDisplay = evDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' Onwards'
              return (
                <motion.div key={ev.key} style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                  <div style={pretitleStyle(PRIMARY)}>{ev.icon} Save the Date</div>
                  <div style={titleX(DARK)}>{ev.label}</div>
                  {[
                    { icon: "📅", label: "Date", val: evDateFull, tsKey: '' },
                    { icon: "⏰", label: "Time", val: evTimeDisplay, tsKey: '' },
                    { icon: "📍", label: "Venue", val: ev.venue, sub: ev.venue_address, tsKey: 'venue_name', subTsKey: 'venue_address' },
                  ].map(d => (
                    <div key={d.label} style={{ display: "flex", alignItems: "flex-start", gap: 16, padding: "12px 0", borderBottom: `1px solid ${PRIMARY_LIGHT}55` }}>
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: `${PRIMARY_LIGHT}44`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 16 }}>{d.icon}</div>
                      <div>
                        <div style={{ fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color: MUTED }}>{d.label}</div>
                        <div style={{ ...(d.tsKey ? ts(d.tsKey) : {}), fontSize: 15, color: DARK, fontWeight: 700, marginTop: 2 }}>{d.val}</div>
                        {d.sub && <div style={{ ...((d as any).subTsKey ? ts((d as any).subTsKey) : {}), fontSize: 12, color: MUTED, marginTop: 2 }}>{d.sub}</div>}
                      </div>
                    </div>
                  ))}
                  {ev.maps_url && (
                    <a href={ev.maps_url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: `${PRIMARY_LIGHT}44`, borderRadius: 100, padding: "10px 20px", fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: PRIMARY, marginTop: 16, textDecoration: "none", fontWeight: 700 }}>
                      📍 View Location on Maps
                    </a>
                  )}
                </motion.div>
              )
            })}

            {/* dilshika-niran- requested extra "Reception" location card,
                shown below the Wedding Ceremony card above — same
                static-card pattern as nimanshi-supun's Church Wedding card,
                since this is a one-off venue/time, not part of the events
                schema (engagement / wedding / homecoming). Time is listed
                before Venue per their request. */}
            {isDilshikaNiran && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>🎉 Save the Date</div>
                <div style={titleX(DARK)}>Reception</div>
                {[
                  { icon: "⏰", label: "Time", val: "7.00 PM onwards" },
                  { icon: "🏨", label: "Venue", val: "Grandeeza Hotel", sub: "Negombo" },
                ].map(d => (
                  <div key={d.label} style={{ display: "flex", alignItems: "flex-start", gap: 16, padding: "12px 0", borderBottom: `1px solid ${PRIMARY_LIGHT}55` }}>
                    <div style={{ width: 36, height: 36, borderRadius: "50%", background: `${PRIMARY_LIGHT}44`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 16 }}>{d.icon}</div>
                    <div>
                      <div style={{ fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color: MUTED }}>{d.label}</div>
                      <div style={{ fontSize: 15, color: DARK, fontWeight: 700, marginTop: 2 }}>{d.val}</div>
                      {d.sub && <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{d.sub}</div>}
                    </div>
                  </div>
                ))}
                <a href="https://www.google.com/maps/place/Grandeeza+Hotel/@7.1855423,79.8562178,17z/data=!4m10!3m9!1s0x3ae2ee5b3997ac1d:0xf856b39f9f7e0490!5m3!1s2027-01-19!4m1!1i2!8m2!3d7.185537!4d79.8587927!16s%2Fg%2F11ckr5lgsc?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D"
                  target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: `${PRIMARY_LIGHT}44`, borderRadius: 100, padding: "10px 20px", fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: PRIMARY, marginTop: 16, textDecoration: "none", fontWeight: 700 }}>
                  📍 View Location on Maps
                </a>
              </motion.div>
            )}

            {/* Countdown — full-width bordered band, matching Floral Romance */}
            {sv.countdown && (
              <div id="savethedate" style={{ background: "#fff", padding: "1.5rem 1rem", textAlign: "center", borderTop: `1px solid ${PRIMARY_LIGHT}`, borderBottom: `1px solid ${PRIMARY_LIGHT}`, marginBottom: 16 }}>
                <div style={{ ...pretitleStyle(PRIMARY), ...ts('countdown_label') }}>{isShethiPutha ? "Counting Down to the Party 🎈" : "Counting Down to Our Big Day"}</div>
                {/* Was hardcoded to the legacy couple.wedding_date field, which
                    stays blank/stale once an admin configures the couple's
                    events individually (engagement/wedding/homecoming) via
                    couple.events — counting down to the wrong date (or
                    nothing). Now targets the same event the Location button
                    and share links already use: the first enabled event in
                    the admin's chosen order, falling back to wedding_date
                    only for couples still on the old single-date setup. */}
                <Countdown targetDate={eventsList[0]?.date || W.date} dark={DARK} tint={TINT_SAGE} labelColor={hasThemeOverride ? MUTED : undefined} />
              </div>
            )}

            {/* RSVP */}
            <div id="rsvp"><RSVP coupleId={couple.id} askDrinking={isShethiPutha ? false : couple.ask_drinking} primary={PRIMARY} dark={DARK} cream={CREAM} muted={MUTED} guestName={guestName} simpleForm={isAnjanaNipuni || isNipuniAnjana} icon={isShethiPutha ? "🎈" : undefined} /></div>

            {/* Timeline */}
            {sv.timeline && W.timeline.length > 0 && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>Our Celebration</div>
                <div style={titleX(DARK)}>{isShethiPutha ? "Party Lineup" : "The Wedding Lineup"}</div>
                <div style={{ position: "relative", paddingLeft: 20 }}>
                  <div style={{ position: "absolute", left: 6, top: 0, bottom: 0, width: 1, background: `${PRIMARY_LIGHT}` }} />
                  {W.timeline.map((t, i) => (
                    <motion.div key={i} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }} viewport={{ once: true }}
                      style={{ position: "relative", padding: "10px 0 10px 20px" }}>
                      <div style={{ position: "absolute", left: -14, top: 14, width: 10, height: 10, borderRadius: "50%", background: PRIMARY, border: "2px solid #fff", boxShadow: `0 0 0 2px ${PRIMARY_LIGHT}` }} />
                      <div style={{ fontSize: 11, fontWeight: 600, color: PRIMARY, letterSpacing: "0.1em" }}>{t.time}</div>
                      <div style={{ fontSize: 13, color: DARK, fontWeight: 500, marginTop: 2 }}>{t.event}</div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Guest Wishes Wall */}
            {((couple as any).enable_guest_wishes ?? false) && (
              <motion.div id="wishes" style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>With Love</div>
                <div style={titleX(DARK)}>{isShethiPutha ? "Wishes for Shethi" : "Wishes for Us"}</div>
                <div style={{ fontSize: 12.5, color: MUTED, textAlign: 'center', marginBottom: 16 }}>
                  Share your wishes and blessings with {isShethiPutha ? displayBride : <>{W.bride} &amp; {W.groom}</>}.
                </div>
                <WishesWall coupleId={couple.id} primary={PRIMARY} primaryLight={PRIMARY_LIGHT} dark={DARK} cream={CREAM} muted={MUTED} />
              </motion.div>
            )}

            {/* Seat finder */}
            {sv.seat_finder && couple.show_seating && Object.keys(W.seats).length > 0 && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>Be Our Guest</div>
                <div style={titleX(DARK)}>Find Your Table</div>
                <div style={{ fontSize: 13, color: MUTED, marginBottom: 12, textAlign: "center" }}>Search your name to find your assigned table</div>
                <SeatFinder seats={W.seats} primary={PRIMARY} dark={DARK} cream={CREAM} muted={MUTED} />
              </motion.div>
            )}

            {/* Music */}
            {sv.music && (
              <motion.div style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>{isShethiPutha ? "Party Tunes 🎶" : "Our Song"}</div>
                <MusicPlayerUI title={W.song} artist={W.artist} audioRef={audioRef} primary={PRIMARY} primaryLight={PRIMARY_LIGHT} dark={DARK} muted={MUTED} />
              </motion.div>
            )}

            {/* Gallery */}
            {sv.gallery && W.gallery.length > 0 && (
              <motion.div id="gallery" style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>Our Story</div>
                <div style={titleX(DARK)}>{isShethiPutha ? "Sweet Memories" : "Our Moments"}</div>
                {isSandaminiChanaka ? (
                  // Full-width slideshow: one photo at a time, auto-advancing
                  // every ~5s with a crossfade. A guest can also swipe
                  // left/right by hand (drag gesture) to move between photos,
                  // and dots below show position — same treatment as the
                  // Sacred Poruwa gallery slideshow.
                  <div style={{ position: "relative", width: "100%", aspectRatio: "4/5", borderRadius: 16, overflow: "hidden", background: `${PRIMARY_LIGHT}33`, boxShadow: "0 4px 16px rgba(0,0,0,0.1)" }}>
                    <AnimatePresence initial={false} mode="wait">
                      <motion.img
                        key={slideIdx}
                        src={W.gallery[slideIdx % slideCount]}
                        alt=""
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6 }}
                        drag={slideCount > 1 ? "x" : false}
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.6}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -50) nextSlide()
                          else if (info.offset.x > 50) prevSlide()
                        }}
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", cursor: slideCount > 1 ? "grab" : "default", touchAction: "pan-y" }}
                        onError={e => { (e.currentTarget as HTMLElement).style.display = "none" }}
                      />
                    </AnimatePresence>
                    {slideCount > 1 && (
                      <div style={{ position: "absolute", bottom: 12, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 6, pointerEvents: "none" }}>
                        {W.gallery.map((_, i) => (
                          <div key={i} style={{ width: i === slideIdx ? 16 : 6, height: 6, borderRadius: 3, background: i === slideIdx ? "#fff" : "rgba(255,255,255,0.55)", transition: "width 0.3s" }} />
                        ))}
                      </div>
                    )}
                  </div>
                ) : isShethiPutha && W.gallery.length === 1 ? (
                  // shethi-putha- only: a single photo sits centered, larger, with a
                  // soft blue frame — the 2-column grid would push it to the left half.
                  <div style={{ maxWidth: 320, margin: "0 auto", borderRadius: 24, overflow: "hidden", background: `${PRIMARY_LIGHT}33`, border: `4px solid ${PRIMARY_LIGHT}`, boxShadow: "0 8px 24px rgba(37,57,94,0.15)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={W.gallery[0]} alt="" style={{ width: "100%", height: "auto", display: "block" }} />
                  </div>
                ) : (
                  <div style={{ columnCount: 2, columnGap: 10 }}>
                    {W.gallery.map((src, i) => (
                      <div key={i} style={{ breakInside: "avoid", marginBottom: 10, borderRadius: 16, overflow: "hidden", background: `${PRIMARY_LIGHT}33`, boxShadow: "0 4px 16px rgba(0,0,0,0.1)" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" style={{ width: "100%", height: "auto", display: "block" }} onError={e => { (e.currentTarget.closest('div') as HTMLElement).style.display = "none" }} />
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* Thank you */}
            {sv.thank_you && (
              <motion.div style={{ ...cardStyle(), borderRadius: 24 }} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                {isShashiniKavishka && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/shashini-kavishka-lotus.png" alt="" style={{ position: "absolute", top: -14, right: -14, width: 88, height: "auto", opacity: 0.16, transform: "rotate(12deg)", pointerEvents: "none" }} />
                )}
                <div style={pretitleStyle(PRIMARY)}>A Special Note</div>
                <div style={titleX(DARK)}>To Our Lovely Guests</div>
                <div style={{ textAlign: "center", fontSize: 13, color: DARK, lineHeight: 2 }}>
                  {isShethiPutha ? "Thank you for being part of our little one's special day. Your love, blessings and presence make it even sweeter!" : (couple as any).thank_you_text || "With hearts full of love and gratitude, we are so happy to celebrate this beautiful chapter of our lives with you. Thank you for your love, your blessings, and for being part of our journey."}
                </div>
                <div style={{ textAlign: "center", marginTop: 18 }}>
                  <div style={{ fontSize: 11, color: MUTED, letterSpacing: "0.1em" }}>With all our love,</div>
                  <div style={{ fontFamily: isShethiPutha ? NAME_FONT_CUTE : useClearNameFont ? "'Cormorant Garamond',serif" : "'Great Vibes',cursive", fontWeight: isShethiPutha ? 400 : useClearNameFont ? 700 : 400, fontStyle: isShethiPutha ? "normal" : useClearNameFont ? "italic" : "normal", fontSize: "1.8rem", color: PRIMARY, marginTop: 4 }}>{isShethiPutha ? displayBride : <>{W.bride} &amp; {W.groom}</>}</div>
                </div>
              </motion.div>
            )}

            {/* Contact Numbers */}
            {contactList.length > 0 && (
              <motion.div id="contact" style={cardStyle()} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div style={pretitleStyle(PRIMARY)}>Get In Touch</div>
                <div style={titleX(DARK)}>Contact Numbers</div>
                <div style={{ display: 'grid', gap: 10 }}>
                  {contactList.map((c, i) => <ContactRow key={i} name={c.name} phone={c.phone} primary={PRIMARY} waLogo={isDilshikaNiran} nameColor={hasThemeOverride ? DARK : undefined} phoneColor={hasThemeOverride ? MUTED : undefined} />)}
                </div>
              </motion.div>
            )}

            <div style={{ padding: "2rem 1.5rem 6rem", textAlign: "center", background: "#fff", borderTop: `1px solid ${PRIMARY_LIGHT}`, borderRadius: "24px 24px 0 0" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10, opacity: 0.6 }}>
                {isShethiPutha ? <span style={{ fontSize: 34 }}>🎈</span> : <svg width={40} height={40} viewBox="0 0 24 24" fill="none"><path d="M12 2C7 6 4 11 4 15a8 8 0 0016 0c0-4-3-9-8-13z" fill={PRIMARY} /></svg>}
              </div>
              <div style={{ fontFamily: "'Great Vibes',cursive", fontSize: "1.5rem", color: PRIMARY, marginBottom: 4 }}>InviteGlow</div>
              <div style={{ fontSize: 9, letterSpacing: "0.3em", textTransform: "uppercase", color: MUTED }}>inviteglow.com · Digital Wedding Invitations</div>
              {((couple as any).enable_footer_social ?? true) && <FooterSocial color={PRIMARY} background={`${PRIMARY}14`} />}
            </div>
          </motion.div>
        )}
      </div>
      {opened && (
        <BottomNavBar
          primary={PRIMARY} accent={hasThemeOverride ? PRIMARY_LIGHT : undefined} dark={DARK}
          mapsUrl={eventsList[0]?.maps_url || couple.maps_url || ''}
          hasWishes={(couple as any).enable_guest_wishes ?? false}
          hasGallery={sv.gallery && W.gallery.length > 0}
          audioRef={audioRef}
        />
      )}
    </div>
  )
}
