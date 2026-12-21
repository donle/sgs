import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardName,
  getHandCards,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MouZhiHengSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const keepCardNames = ['wuzhongshengyou', 'peach', 'guohechaiqiao', 'lebusishu', 'jink'];
    const cards = sortCardsAsc(
      room,
      getHandCards(ai).filter(cardId => {
        if (keepCardNames.includes(getCardName(cardId))) {
          return false;
        }
        try {
          return room.canDropCard(ai.Id, cardId) && skill.isAvailableCard(ai.Id, room, cardId, [], []);
        } catch {
          return false;
        }
      }),
    );
    if (cards.length === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: cards.length,
      maxCards: cards.length,
      cardFilter: cardId => cards.includes(cardId),
    });
  }
}
