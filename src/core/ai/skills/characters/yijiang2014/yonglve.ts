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
    let target: Player;
    try {
      target = room.getPlayerById(event.playerId);
    } catch {
      return undefined;
    }
    let withinAttack = false;
    try {
      withinAttack = room.withinAttackDistance(ai, target);
    } catch {
      withinAttack = false;
    }
    if (isFriendly(room, ai, target)) {
      return withinAttack ? triggerInvoke(ai, skill) : undefined;
    }
    return withinAttack ? undefined : triggerInvoke(ai, skill);
  }
}
