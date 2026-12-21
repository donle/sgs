import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JiYuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { dying?: string; toId?: string; playerId?: string } | undefined;
    const targetId = event?.dying || event?.toId || event?.playerId;
    if (targetId && (targetId === ai.Id || isFriendly(room, ai, targetId))) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
