import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZhiManSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { fromId?: string; toId?: string; damage?: number } | undefined;
    if (!event?.toId || event.fromId !== ai.Id || isFriendly(room, ai, event.toId)) {
      return undefined;
    }
    const target = room.getPlayerById(event.toId);
    const damage = event.damage || 1;
    if (target.Dead || target.Hp <= damage || target.getPlayerCards().length === 0) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
