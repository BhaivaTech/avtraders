import React, { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { socket as sharedSocket } from "../lib/socket.js";
import { WHATSAPP_CHANNEL_URL } from '../lib/config.js';
import './Home.css';
import HomeAnnouncements from '../components/HomeAnnouncements.jsx';
import CinematicSeason from '../components/CinematicSeason.jsx';
import EbookBanner from '../components/EbookBanner.jsx';
import HomeSections from '../components/HomeSections.jsx';

/** WhatsApp channel invitation, shown once the visitor reaches the photo gallery.
    Closing it hides it for a week. */
function WhatsAppChannelPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!WHATSAPP_CHANNEL_URL) return undefined;
    const until = localStorage.getItem("waPopupDismissedUntil");
    if (until && Date.now() <= Number(until)) return undefined;
    const gallery = document.querySelector('.hs-gallery');
    if (!gallery || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setOpen(true);
    }, { threshold: 0.4 });
    observer.observe(gallery);
    return () => observer.disconnect();
  }, []);

  const closeForAWeek = () => {
    localStorage.setItem("waPopupDismissedUntil", String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    setOpen(false);
  };

  if (!open) return null;
  return (
    <aside className="wa-popup" aria-label="Join our WhatsApp Channel">
      <img src="/images/home/founder.webp" alt="" />
      <div>
        <strong>Dr A Venugopal on WhatsApp</strong>
        <p>Shop timings, holiday alerts and farming tips. 1.5K+ followers.</p>
        <a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noreferrer">Join the channel</a>
      </div>
      <button type="button" aria-label="Close for a week" onClick={closeForAWeek}>×</button>
    </aside>
  );
}

export default function Home() {
  /* ---- Announcements state ---- */
  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [annError, setAnnError] = useState("");

  const loadAnnouncements = useCallback(async () => {
    try {
      setAnnLoading(true);
      setAnnError("");
      const res = await api.get("/announcements", {
        withCredentials: true,
      });
      const list =
        Array.isArray(res?.data) ? res.data
          : Array.isArray(res?.data?.items) ? res.data.items
            : [];
      setAnnouncements(list);
    } catch (e) {
      console.error("loadAnnouncements failed", e);
      setAnnouncements([]);
      setAnnError("Could not load announcements right now.");
    } finally {
      setAnnLoading(false);
    }
  }, []);

  useEffect(() => { loadAnnouncements(); }, [loadAnnouncements]);

  /* ---- Chat notification badge ---- */
  const [chatCount, setChatCount] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("farmerNotifCount");
      const n = raw ? parseInt(raw, 10) || 0 : 0;
      setChatCount(n);
    } catch { }
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "farmerNotifCount") {
        const n = e.newValue ? parseInt(e.newValue, 10) || 0 : 0;
        setChatCount(n);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    const s = sharedSocket;
    if (!s) return;
    const onNew = (payload = {}) => {
      if (window.location.pathname.includes("/farmers")) return;
      const role = payload.sender_role?.toLowerCase?.() || "";
      const isFromAdmin =
        role === "admin" || role === "support" || role === "staff" ||
        role === "team" || role === "" || role === undefined;
      if (!isFromAdmin) return;
      try {
        const raw = localStorage.getItem("farmerNotifCount") || "0";
        const prev = parseInt(raw, 10) || 0;
        const next = Math.min(999, prev + 1);
        localStorage.setItem("farmerNotifCount", String(next));
        setChatCount(next);
      } catch (e) { console.error("notifCount update failed", e); }
    };
    s.on("chat:new_message", onNew);
    return () => s.off("chat:new_message", onNew);
  }, []);

  const openChat = () => {
    try { localStorage.setItem("farmerNotifCount", "0"); } catch { }
    setChatCount(0);
    window.location.href = "/farmers";
  };

  return (
    <>
      <CinematicSeason />
      <div className="h-root">
        <EbookBanner />
        <WhatsAppChannelPopup />
        <HomeAnnouncements items={announcements} loading={annLoading} error={annError} onRetry={loadAnnouncements} />
        <HomeSections />
        <button type="button" className="h-chat-fab" onClick={openChat}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" /></svg>
          <span className="h-chat-fab-label">Ask an expert</span>
          {chatCount > 0 && <span className="h-chat-fab-badge" aria-label={`${chatCount} unread`}>{chatCount > 99 ? "99+" : chatCount}</span>}
        </button>
      </div>
    </>
  );
}
