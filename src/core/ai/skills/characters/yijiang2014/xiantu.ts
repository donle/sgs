import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class XianTuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targetId = (onEvent as { playerId?: string } | undefined)?.playerId;
    if (!targetId || !isFriendly(room, ai, targetId) || ai.Hp <= 1) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
