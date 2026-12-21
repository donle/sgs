import { Card } from 'core/cards/card';
import { CardChoosingOptions, CardId } from 'core/cards/libs/card_props';
import { Character, CharacterId } from 'core/characters/character';
import { OptionPromptProps } from 'core/event/event.server';
import { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import { GameMode } from 'core/shares/types/room_props';
import { PatchedTranslationObject } from 'core/translations/translation_json_tool';
import { ElectronLoader } from 'electron_loader/electron_loader';

export const enum RoomDialogType {
  CardDisplay = 'card_display',
  CharacterSelector = 'character_selector',
  CardSelector = 'card_selector',
  CardCategory = 'card_category',
  GuanXing = 'guanxing',
  WuGuFengDeng = 'wugufengdeng',
  GameOver = 'game_over',
}

export type CardDisplayDialogDescriptor = {
  type: RoomDialogType.CardDisplay;
  cards: CardId[];
  onConfirm(): void;
  from?: Player;
};

export type CharacterSelectorDialogDescriptor = {
  type: RoomDialogType.CharacterSelector;
  characterIds: CharacterId[];
  selectedCharacters?: CharacterId[];
  onClick?(character: Character): void;
};

export type CardSelectorDialogDescriptor = {
  type: RoomDialogType.CardSelector;
  options: CardChoosingOptions | CardId[] | number;
  title?: string;
  isCharacterCard?: boolean;
  onClick?(card: Card | number, fromArea: PlayerCardsArea): void;
  isCardDisabled?(card: Card): boolean;
};

export type CardCategoryDialogDescriptor = {
  type: RoomDialogType.CardCategory;
  cardNames: string[];
  onClick(cardName: string): void;
};

export type GuanXingDialogDescriptor = {
  type: RoomDialogType.GuanXing;
  cards: Card[];
  top: number;
  topStackName: string;
  bottom: number;
  bottomStackName: string;
  onConfirm?(top: Card[], bottom: Card[]): () => void;
  title?: string;
  movable?: boolean;
  topMaxCard?: number;
  topMinCard?: number;
  bottomMaxCard?: number;
  bottomMinCard?: number;
};

export type WuGuFengDengDialogDescriptor = {
  type: RoomDialogType.WuGuFengDeng;
  cards: CardId[];
  selected: {
    card: CardId;
    playerObjectText?: string;
  }[];
  unselectable?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  onClick?(card: Card): void;
};

export type GameOverDialogDescriptor = {
  type: RoomDialogType.GameOver;
  electron: ElectronLoader;
  gameMode: GameMode;
  winners: Player[];
  losers: Player[];
  onBackingToWaitingRoom?(): void;
};

export type RoomDialogDescriptor =
  | CardDisplayDialogDescriptor
  | CharacterSelectorDialogDescriptor
  | CardSelectorDialogDescriptor
  | CardCategoryDialogDescriptor
  | GuanXingDialogDescriptor
  | WuGuFengDengDialogDescriptor
  | GameOverDialogDescriptor;

export type RoomConversationDescriptor = {
  conversation: string | PatchedTranslationObject;
  optionsActionHanlder?: {
    [option: string]: () => void;
  };
  optionPrompt?: OptionPromptProps[];
};
