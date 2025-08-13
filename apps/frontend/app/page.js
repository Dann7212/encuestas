'use client';
import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function Home() {
  const [candidates, setCandidates] = useState([]);
  const [fingerprint, setFingerprint] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('fingerprint');
    if (stored) {
      setFingerprint(stored);
    } else {
      const fp = crypto.randomUUID();
      localStorage.setItem('fingerprint', fp);
      setFingerprint(fp);
    }
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/candidates`).then(async (res) => {
      const data = await res.json();
      setCandidates(data);
    });
  }, []);

  const vote = async (candidateId) => {
    await fetch(`${API_URL}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId, fingerprint }),
    });
    alert('Voto enviado');
  };

  return (
    <main>
      <h1>Encuesta</h1>
      {candidates.map((c) => (
        <div key={c.id} style={{ marginBottom: '1rem' }}>
          <span>{c.name}</span>
          <button onClick={() => vote(c.id)} style={{ marginLeft: '1rem' }}>
            Votar
          </button>
        </div>
      ))}
    </main>
  );
}
