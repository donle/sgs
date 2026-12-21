import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class DaWuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const candidates = [ai, ...getFriends(room, ai)].sort((a, b) => a.Hp - b.Hp);
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: Math.min(4, candidates.length),
      ignoreCards: true,
    });
  }
}
