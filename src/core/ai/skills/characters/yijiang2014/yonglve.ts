import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class YongLveSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { playerId?: string } | undefined;
    if (!event?.playerId) {
      return undefined;
    }
    const target = room.getPlayerById(event.playerId);
    if (isFriendly(room, ai, target)) {
      return triggerInvoke(ai, skill);
    }
    let withinAttack = false;
    try {
      withinAttack = room.withinAttackDistance(ai, target);
    } catch {
      withinAttack = false;
    }
    return withinAttack ? undefined : triggerInvoke(ai, skill);
  }
}
