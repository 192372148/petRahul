'use client';

import React, { useState } from 'react';
import { Mail, MapPin, Send } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  }

  return (
    <PublicShell>
      <div style={{ marginBottom: 24 }}>
        <span className="eyebrow">GET IN TOUCH</span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 8px' }}>Contact Us</h1>
        <p className="muted">
          Questions about shelter onboarding, rescuer verification, or partnerships? Send us a note.
        </p>
      </div>

      <div className="two-col">
        <section className="panel">
          <h3 style={{ marginTop: 0 }}>Send a Message</h3>
          {sent && (
            <div className="alert success">
              Thank you for reaching out! Our Save the Paws coordination team has received your
              inquiry.
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <label className="field">
              Your name
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              Topic
              <select value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Rescuer Verification">Rescuer / Vet Verification</option>
                <option value="Shelter Partnership">Shelter / NGO Partnership</option>
                <option value="Technical Support">Technical Support</option>
              </select>
            </label>
            <label className="field">
              Message
              <textarea
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help?"
              />
            </label>
            <button className="primary-btn full" type="submit">
              <Send size={15} /> Send Message
            </button>
          </form>
        </section>

        <section className="panel">
          <h3 style={{ marginTop: 0 }}>Coordination Desk</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 14 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Mail size={18} color="#315d43" />
              <span>support@savethepaws.org</span>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <MapPin size={18} color="#315d43" />
              <span>Chennai & Partner City Rescue Networks</span>
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
