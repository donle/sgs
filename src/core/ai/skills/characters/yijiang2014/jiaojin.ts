import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JiaoJinSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { fromId?: string; toId?: string } | undefined;
    if (!event?.fromId || event.toId !== ai.Id || isFriendly(room, ai, event.fromId)) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
