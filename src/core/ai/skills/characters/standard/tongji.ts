import {
  CharacterTriggerSkillTrigger,
  hasCardInHand,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class TongJiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targetId = (onEvent as { toId?: string } | undefined)?.toId;
    if (!targetId) {
      return undefined;
    }
    const target = room.getPlayerById(targetId);
    if (hasCardInHand(ai, 'jink')) {
      return triggerInvoke(ai, skill);
    }
    if (isFriendly(room, ai, target) && target.Hp <= 1 && ai.Hp > 2) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
