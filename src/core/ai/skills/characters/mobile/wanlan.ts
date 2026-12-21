import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class WanLanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const dyingId =
      (onEvent as { dying?: string; toId?: string } | undefined)?.dying ||
      (onEvent as { toId?: string } | undefined)?.toId;
    if (dyingId && (dyingId === ai.Id || isFriendly(room, ai, dyingId))) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
