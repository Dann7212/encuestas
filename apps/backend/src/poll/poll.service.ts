import { Injectable } from '@nestjs/common';

interface Candidate {
  id: number;
  name: string;
}

interface VoteRecord {
  [candidateId: number]: number;
}

interface DeviceRecord {
  lastVoteDate: string;
}

@Injectable()
export class PollService {
  private candidates: Candidate[] = [
    { id: 1, name: 'Candidato A' },
    { id: 2, name: 'Candidato B' },
  ];

  private votes: VoteRecord = {};
  private devices = new Map<string, DeviceRecord>();

  getCandidates(): Candidate[] {
    return this.candidates;
  }

  vote(candidateId: number, fingerprint: string): { success: boolean; message: string } {
    const today = new Date().toISOString().slice(0, 10);
    const record = this.devices.get(fingerprint);

    if (record && record.lastVoteDate === today) {
      return { success: false, message: 'Ya has votado hoy.' };
    }

    this.devices.set(fingerprint, { lastVoteDate: today });
    this.votes[candidateId] = (this.votes[candidateId] || 0) + 1;
    return { success: true, message: 'Voto registrado.' };
  }

  results(): { candidateId: number; votes: number }[] {
    return this.candidates.map((c) => ({ candidateId: c.id, votes: this.votes[c.id] || 0 }));
  }
}
