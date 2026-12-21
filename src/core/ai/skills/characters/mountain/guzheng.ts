import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardMoveArea } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class GuZhengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { playerId?: string } | undefined;
    if (!event?.playerId) {
      return triggerInvoke(ai, skill);
    }
    if (isFriendly(room, ai, event.playerId)) {
      return triggerInvoke(ai, skill);
    }
    let handDropCount = 0;
    try {
      const events = room.Analytics.getCardDropRecord(event.playerId, 'phase') || [];
      for (const moveEvent of events as any[]) {
        for (const info of moveEvent.infos || []) {
          for (const cardInfo of info.movingCards || []) {
            if (cardInfo.fromArea === CardMoveArea.HandArea) {
              handDropCount++;
            }
          }
        }
      }
    } catch {
      return triggerInvoke(ai, skill);
    }
    return handDropCount > 1 ? triggerInvoke(ai, skill) : undefined;
  }
}
