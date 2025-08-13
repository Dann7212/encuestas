import { Body, Controller, Get, Post } from '@nestjs/common';
import { PollService } from './poll.service';

@Controller()
export class PollController {
  constructor(private readonly pollService: PollService) {}

  @Get('candidates')
  getCandidates() {
    return this.pollService.getCandidates();
  }

  @Post('vote')
  vote(@Body() body: { candidateId: number; fingerprint: string }) {
    return this.pollService.vote(body.candidateId, body.fingerprint);
  }

  @Get('results')
  getResults() {
    return this.pollService.results();
  }
}
