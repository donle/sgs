import {
  CharacterTriggerSkillTrigger,
  cardValue,
  handCount,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardType } from 'core/cards/card';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class QingXiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targetId = onEvent?.toId as string | undefined;
    if (!targetId || isFriendly(room, ai, targetId)) {
      return undefined;
    }
    let target: Player;
    try {
      target = room.getPlayerById(targetId);
    } catch {
      return undefined;
    }
    if (target.Dead) {
      return undefined;
    }
    const weaponId = ai.getEquipment(CardType.Weapon);
    const weaponValue = weaponId !== undefined ? cardValue(weaponId) : 0;
    if (weaponId !== undefined && weaponValue >= 40 && handCount(target) > 0 && target.Hp > 2) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
