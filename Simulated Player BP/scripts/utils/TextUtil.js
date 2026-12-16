class _TextUtil {
    /**
     * Converts the given string to title case format.
     * @param str - The string to convert to title case.
     * @returns The given string title-cased.
     */ static titleCase(str) {
        return str.toLowerCase().split(" ").map((word)=>word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
    }
    /**
     * Formats a list of player names for use in a say message, where the last separator is a translation key.
     * @param playerNames The list of player names to format
     * @return List of rawtext objects with the correct separators
     */ static formatPlayerListForSay(playerNames, lastSeparatorTranslationKey) {
        if (playerNames.length === 0) return [];
        if (playerNames.length === 1) return [
            {
                text: playerNames[0]
            },
            {
                text: " "
            }
        ];
        const result = [];
        for(let i = 0; i < playerNames.length; i++){
            if (i > 0 && i === playerNames.length - 1) {
                result.push({
                    text: " "
                });
                result.push({
                    translate: lastSeparatorTranslationKey
                });
                result.push({
                    text: " "
                });
            } else if (i > 0) {
                result.push({
                    text: ","
                });
                result.push({
                    text: " "
                });
            }
            result.push({
                text: playerNames[i]
            });
        }
        result.push({
            text: " "
        });
        return result;
    }
    /**
     * Converts the given number of seconds to a colon-separated time format.
     * @param seconds - The number of seconds to convert.
     * @returns The time in the format "MM:SS".
     */ static convertSecondsToColonTime(seconds) {
        const minutes = Math.floor(seconds / 60).toString();
        const secondsLeft = Math.floor(seconds % 60).toString();
        return `${minutes.padStart(2, "0")}:${secondsLeft.padStart(2, "0")}`;
    }
    /**
     * Converts the given number of seconds to a string representation in the format "mm:ss.SS".
     * @param seconds - The number of seconds to convert.
     * @returns A string representation of the time in the format "mm:ss.SS".
     */ static convertSecondsToColonTimeWithMilliseconds(seconds) {
        // 2 digits after decimal point
        const minutes = Math.floor(seconds / 60).toString();
        const secondsLeft = Math.floor(seconds % 60).toString();
        const milliseconds = Math.round(seconds % 1 * 100).toString();
        return `${minutes.padStart(2, "0")}:${secondsLeft.padStart(2, "0")}.${milliseconds.padStart(2, "0")}`;
    }
    /**
     * Converts the given number of ticks to a colon-separated time format.
     * @param ticks The number of ticks to convert.
     * @returns The converted time in the format HH:MM:SS.
     */ static convertTicksToColonTime(ticks) {
        return this.convertSecondsToColonTime(Math.round(ticks / 20));
    }
    /**
     * Validates and parses a time string in HH:MM or HH:MM:SS format.
     * @param timeString The time string to validate (e.g., "14:00", "9:30", "14:30:45")
     * @returns An object with hours, minutes, and seconds if valid, or null if invalid
     */ static parseTimeString(timeString) {
        if (typeof timeString !== "string") {
            const args = {
                type: typeof timeString,
                value: timeString
            };
            console.error(`Invalid timeString, expected string. Args = ${JSON.stringify(args)} `);
            return null;
        }
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5]?[0-9])(?::([0-5]?[0-9]))?$/;
        const match = timeString.match(timeRegex);
        if (!match) {
            const args = {
                timeString
            };
            console.error(`Invalid time format. Args = ${JSON.stringify(args)} `);
            return null;
        }
        const hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const seconds = match[3] ? parseInt(match[3], 10) : 0;
        // Double-check bounds (regex should catch this, but being extra safe)
        if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
            const args = {
                timeString,
                hours: hours.toString(),
                minutes: minutes.toString(),
                seconds: seconds.toString()
            };
            console.error(`Time components out of bounds. Args = ${JSON.stringify(args)} `);
            return null;
        }
        return {
            hours,
            minutes,
            seconds
        };
    }
    /**
     * Calculates the byte length of a string when encoded in UTF-8.
     * This is the length that the UI needs for string splicing
     * This function was generated by AI
     * @param str The string to measure
     * @returns The byte length of the string in UTF-8
     */ static getUtf8ByteLength(str) {
        let byteLength = 0;
        for(let i = 0; i < str.length; i++){
            const code = str.charCodeAt(i);
            if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
                // High surrogate followed by low surrogate (4-byte UTF-8)
                const next = str.charCodeAt(i + 1);
                if (next >= 0xdc00 && next <= 0xdfff) {
                    byteLength += 4;
                    i++; // Skip the low surrogate
                    continue;
                }
            }
            if (code < 0x80) byteLength += 1;
            else if (code < 0x800) byteLength += 2;
            else byteLength += 3;
        }
        // Replace emoji shortcodes with 3 bytes each
        const emojiShortcodeRegex = /:[a-zA-Z0-9_+-]+:/g;
        const matches = str.match(emojiShortcodeRegex);
        for (const match of matches ?? []){
            byteLength -= match.length;
            byteLength += 3;
        }
        return byteLength;
    }
    /**
     * Returns a consistent color code for a string
     * Same entity ID will always return the same color.
     * @remarks This does not use the black color, since that is not easy to
     * read on the dark background of the UI and white, since that is the default color
     * @returns A color code in the format "§x" where x is a hex digit from 1 to e
     */ static getHashedColor(string) {
        const colors = [
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "a",
            "b",
            "c",
            "d",
            "e"
        ];
        let hash = 0;
        for(let i = 0; i < string.length; i++){
            hash = (hash << 5) - hash + string.charCodeAt(i);
            hash = hash & hash; // Convert to 32bit integer
        }
        return `§${colors[Math.abs(hash) % colors.length]}`;
    }
}
globalThis.TextUtil = _TextUtil;

//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbIlRleHRVdGlsLnRzIl0sInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IFJhd01lc3NhZ2UgfSBmcm9tIFwiQG1pbmVjcmFmdC9zZXJ2ZXJcIjtcclxuXHJcbmNsYXNzIF9UZXh0VXRpbCB7XHJcbiAgICAvKipcclxuICAgICAqIENvbnZlcnRzIHRoZSBnaXZlbiBzdHJpbmcgdG8gdGl0bGUgY2FzZSBmb3JtYXQuXHJcbiAgICAgKiBAcGFyYW0gc3RyIC0gVGhlIHN0cmluZyB0byBjb252ZXJ0IHRvIHRpdGxlIGNhc2UuXHJcbiAgICAgKiBAcmV0dXJucyBUaGUgZ2l2ZW4gc3RyaW5nIHRpdGxlLWNhc2VkLlxyXG4gICAgICovXHJcbiAgICBwdWJsaWMgc3RhdGljIHRpdGxlQ2FzZShzdHI6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICAgICAgcmV0dXJuIHN0clxyXG4gICAgICAgICAgICAudG9Mb3dlckNhc2UoKVxyXG4gICAgICAgICAgICAuc3BsaXQoXCIgXCIpXHJcbiAgICAgICAgICAgIC5tYXAoKHdvcmQpID0+IHdvcmQuY2hhckF0KDApLnRvVXBwZXJDYXNlKCkgKyB3b3JkLnNsaWNlKDEpKVxyXG4gICAgICAgICAgICAuam9pbihcIiBcIik7XHJcbiAgICB9XHJcblxyXG4gICAgLyoqXHJcbiAgICAgKiBGb3JtYXRzIGEgbGlzdCBvZiBwbGF5ZXIgbmFtZXMgZm9yIHVzZSBpbiBhIHNheSBtZXNzYWdlLCB3aGVyZSB0aGUgbGFzdCBzZXBhcmF0b3IgaXMgYSB0cmFuc2xhdGlvbiBrZXkuXHJcbiAgICAgKiBAcGFyYW0gcGxheWVyTmFtZXMgVGhlIGxpc3Qgb2YgcGxheWVyIG5hbWVzIHRvIGZvcm1hdFxyXG4gICAgICogQHJldHVybiBMaXN0IG9mIHJhd3RleHQgb2JqZWN0cyB3aXRoIHRoZSBjb3JyZWN0IHNlcGFyYXRvcnNcclxuICAgICAqL1xyXG4gICAgcHVibGljIHN0YXRpYyBmb3JtYXRQbGF5ZXJMaXN0Rm9yU2F5KHBsYXllck5hbWVzOiBzdHJpbmdbXSwgbGFzdFNlcGFyYXRvclRyYW5zbGF0aW9uS2V5OiBzdHJpbmcpOiBSYXdNZXNzYWdlW10ge1xyXG4gICAgICAgIGlmIChwbGF5ZXJOYW1lcy5sZW5ndGggPT09IDApIHJldHVybiBbXTtcclxuICAgICAgICBpZiAocGxheWVyTmFtZXMubGVuZ3RoID09PSAxKSByZXR1cm4gW3sgdGV4dDogcGxheWVyTmFtZXNbMF0gfSwgeyB0ZXh0OiBcIiBcIiB9XTtcclxuXHJcbiAgICAgICAgY29uc3QgcmVzdWx0OiBSYXdNZXNzYWdlW10gPSBbXTtcclxuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBsYXllck5hbWVzLmxlbmd0aDsgaSsrKSB7XHJcbiAgICAgICAgICAgIGlmIChpID4gMCAmJiBpID09PSBwbGF5ZXJOYW1lcy5sZW5ndGggLSAxKSB7XHJcbiAgICAgICAgICAgICAgICByZXN1bHQucHVzaCh7IHRleHQ6IFwiIFwiIH0pO1xyXG4gICAgICAgICAgICAgICAgcmVzdWx0LnB1c2goeyB0cmFuc2xhdGU6IGxhc3RTZXBhcmF0b3JUcmFuc2xhdGlvbktleSB9KTtcclxuICAgICAgICAgICAgICAgIHJlc3VsdC5wdXNoKHsgdGV4dDogXCIgXCIgfSk7XHJcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoaSA+IDApIHtcclxuICAgICAgICAgICAgICAgIHJlc3VsdC5wdXNoKHsgdGV4dDogXCIsXCIgfSk7XHJcbiAgICAgICAgICAgICAgICByZXN1bHQucHVzaCh7IHRleHQ6IFwiIFwiIH0pO1xyXG4gICAgICAgICAgICB9XHJcbiAgICAgICAgICAgIHJlc3VsdC5wdXNoKHsgdGV4dDogcGxheWVyTmFtZXNbaV0gfSk7XHJcbiAgICAgICAgfVxyXG4gICAgICAgIHJlc3VsdC5wdXNoKHsgdGV4dDogXCIgXCIgfSk7XHJcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcclxuICAgIH1cclxuXHJcbiAgICAvKipcclxuICAgICAqIENvbnZlcnRzIHRoZSBnaXZlbiBudW1iZXIgb2Ygc2Vjb25kcyB0byBhIGNvbG9uLXNlcGFyYXRlZCB0aW1lIGZvcm1hdC5cclxuICAgICAqIEBwYXJhbSBzZWNvbmRzIC0gVGhlIG51bWJlciBvZiBzZWNvbmRzIHRvIGNvbnZlcnQuXHJcbiAgICAgKiBAcmV0dXJucyBUaGUgdGltZSBpbiB0aGUgZm9ybWF0IFwiTU06U1NcIi5cclxuICAgICAqL1xyXG4gICAgcHVibGljIHN0YXRpYyBjb252ZXJ0U2Vjb25kc1RvQ29sb25UaW1lKHNlY29uZHM6IG51bWJlcikge1xyXG4gICAgICAgIGNvbnN0IG1pbnV0ZXMgPSBNYXRoLmZsb29yKHNlY29uZHMgLyA2MCkudG9TdHJpbmcoKTtcclxuICAgICAgICBjb25zdCBzZWNvbmRzTGVmdCA9IE1hdGguZmxvb3Ioc2Vjb25kcyAlIDYwKS50b1N0cmluZygpO1xyXG4gICAgICAgIHJldHVybiBgJHttaW51dGVzLnBhZFN0YXJ0KDIsIFwiMFwiKX06JHtzZWNvbmRzTGVmdC5wYWRTdGFydCgyLCBcIjBcIil9YDtcclxuICAgIH1cclxuXHJcbiAgICAvKipcclxuICAgICAqIENvbnZlcnRzIHRoZSBnaXZlbiBudW1iZXIgb2Ygc2Vjb25kcyB0byBhIHN0cmluZyByZXByZXNlbnRhdGlvbiBpbiB0aGUgZm9ybWF0IFwibW06c3MuU1NcIi5cclxuICAgICAqIEBwYXJhbSBzZWNvbmRzIC0gVGhlIG51bWJlciBvZiBzZWNvbmRzIHRvIGNvbnZlcnQuXHJcbiAgICAgKiBAcmV0dXJucyBBIHN0cmluZyByZXByZXNlbnRhdGlvbiBvZiB0aGUgdGltZSBpbiB0aGUgZm9ybWF0IFwibW06c3MuU1NcIi5cclxuICAgICAqL1xyXG4gICAgcHVibGljIHN0YXRpYyBjb252ZXJ0U2Vjb25kc1RvQ29sb25UaW1lV2l0aE1pbGxpc2Vjb25kcyhzZWNvbmRzOiBudW1iZXIpIHtcclxuICAgICAgICAvLyAyIGRpZ2l0cyBhZnRlciBkZWNpbWFsIHBvaW50XHJcbiAgICAgICAgY29uc3QgbWludXRlcyA9IE1hdGguZmxvb3Ioc2Vjb25kcyAvIDYwKS50b1N0cmluZygpO1xyXG4gICAgICAgIGNvbnN0IHNlY29uZHNMZWZ0ID0gTWF0aC5mbG9vcihzZWNvbmRzICUgNjApLnRvU3RyaW5nKCk7XHJcbiAgICAgICAgY29uc3QgbWlsbGlzZWNvbmRzID0gTWF0aC5yb3VuZCgoc2Vjb25kcyAlIDEpICogMTAwKS50b1N0cmluZygpO1xyXG4gICAgICAgIHJldHVybiBgJHttaW51dGVzLnBhZFN0YXJ0KDIsIFwiMFwiKX06JHtzZWNvbmRzTGVmdC5wYWRTdGFydCgyLCBcIjBcIil9LiR7bWlsbGlzZWNvbmRzLnBhZFN0YXJ0KDIsIFwiMFwiKX1gO1xyXG4gICAgfVxyXG5cclxuICAgIC8qKlxyXG4gICAgICogQ29udmVydHMgdGhlIGdpdmVuIG51bWJlciBvZiB0aWNrcyB0byBhIGNvbG9uLXNlcGFyYXRlZCB0aW1lIGZvcm1hdC5cclxuICAgICAqIEBwYXJhbSB0aWNrcyBUaGUgbnVtYmVyIG9mIHRpY2tzIHRvIGNvbnZlcnQuXHJcbiAgICAgKiBAcmV0dXJucyBUaGUgY29udmVydGVkIHRpbWUgaW4gdGhlIGZvcm1hdCBISDpNTTpTUy5cclxuICAgICAqL1xyXG4gICAgcHVibGljIHN0YXRpYyBjb252ZXJ0VGlja3NUb0NvbG9uVGltZSh0aWNrczogbnVtYmVyKSB7XHJcbiAgICAgICAgcmV0dXJuIHRoaXMuY29udmVydFNlY29uZHNUb0NvbG9uVGltZShNYXRoLnJvdW5kKHRpY2tzIC8gMjApKTtcclxuICAgIH1cclxuXHJcbiAgICAvKipcclxuICAgICAqIFZhbGlkYXRlcyBhbmQgcGFyc2VzIGEgdGltZSBzdHJpbmcgaW4gSEg6TU0gb3IgSEg6TU06U1MgZm9ybWF0LlxyXG4gICAgICogQHBhcmFtIHRpbWVTdHJpbmcgVGhlIHRpbWUgc3RyaW5nIHRvIHZhbGlkYXRlIChlLmcuLCBcIjE0OjAwXCIsIFwiOTozMFwiLCBcIjE0OjMwOjQ1XCIpXHJcbiAgICAgKiBAcmV0dXJucyBBbiBvYmplY3Qgd2l0aCBob3VycywgbWludXRlcywgYW5kIHNlY29uZHMgaWYgdmFsaWQsIG9yIG51bGwgaWYgaW52YWxpZFxyXG4gICAgICovXHJcbiAgICBwdWJsaWMgc3RhdGljIHBhcnNlVGltZVN0cmluZyh0aW1lU3RyaW5nOiBzdHJpbmcpOiB7IGhvdXJzOiBudW1iZXI7IG1pbnV0ZXM6IG51bWJlcjsgc2Vjb25kczogbnVtYmVyIH0gfCBudWxsIHtcclxuICAgICAgICBpZiAodHlwZW9mIHRpbWVTdHJpbmcgIT09IFwic3RyaW5nXCIpIHtcclxuICAgICAgICAgICAgY29uc3QgYXJncyA9IHsgdHlwZTogdHlwZW9mIHRpbWVTdHJpbmcsIHZhbHVlOiB0aW1lU3RyaW5nIH07XHJcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoYEludmFsaWQgdGltZVN0cmluZywgZXhwZWN0ZWQgc3RyaW5nLiBBcmdzID0gJHtKU09OLnN0cmluZ2lmeShhcmdzKX0gYCk7XHJcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xyXG4gICAgICAgIH1cclxuXHJcbiAgICAgICAgY29uc3QgdGltZVJlZ2V4ID0gL14oWzAtMV0/WzAtOV18MlswLTNdKTooWzAtNV0/WzAtOV0pKD86OihbMC01XT9bMC05XSkpPyQvO1xyXG4gICAgICAgIGNvbnN0IG1hdGNoID0gdGltZVN0cmluZy5tYXRjaCh0aW1lUmVnZXgpO1xyXG5cclxuICAgICAgICBpZiAoIW1hdGNoKSB7XHJcbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSB7IHRpbWVTdHJpbmcgfTtcclxuICAgICAgICAgICAgY29uc29sZS5lcnJvcihgSW52YWxpZCB0aW1lIGZvcm1hdC4gQXJncyA9ICR7SlNPTi5zdHJpbmdpZnkoYXJncyl9IGApO1xyXG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcclxuICAgICAgICB9XHJcblxyXG4gICAgICAgIGNvbnN0IGhvdXJzID0gcGFyc2VJbnQobWF0Y2hbMV0sIDEwKTtcclxuICAgICAgICBjb25zdCBtaW51dGVzID0gcGFyc2VJbnQobWF0Y2hbMl0sIDEwKTtcclxuICAgICAgICBjb25zdCBzZWNvbmRzID0gbWF0Y2hbM10gPyBwYXJzZUludChtYXRjaFszXSwgMTApIDogMDtcclxuXHJcbiAgICAgICAgLy8gRG91YmxlLWNoZWNrIGJvdW5kcyAocmVnZXggc2hvdWxkIGNhdGNoIHRoaXMsIGJ1dCBiZWluZyBleHRyYSBzYWZlKVxyXG4gICAgICAgIGlmIChob3VycyA8IDAgfHwgaG91cnMgPiAyMyB8fCBtaW51dGVzIDwgMCB8fCBtaW51dGVzID4gNTkgfHwgc2Vjb25kcyA8IDAgfHwgc2Vjb25kcyA+IDU5KSB7XHJcbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSB7XHJcbiAgICAgICAgICAgICAgICB0aW1lU3RyaW5nLFxyXG4gICAgICAgICAgICAgICAgaG91cnM6IGhvdXJzLnRvU3RyaW5nKCksXHJcbiAgICAgICAgICAgICAgICBtaW51dGVzOiBtaW51dGVzLnRvU3RyaW5nKCksXHJcbiAgICAgICAgICAgICAgICBzZWNvbmRzOiBzZWNvbmRzLnRvU3RyaW5nKCksXHJcbiAgICAgICAgICAgIH07XHJcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoYFRpbWUgY29tcG9uZW50cyBvdXQgb2YgYm91bmRzLiBBcmdzID0gJHtKU09OLnN0cmluZ2lmeShhcmdzKX0gYCk7XHJcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xyXG4gICAgICAgIH1cclxuXHJcbiAgICAgICAgcmV0dXJuIHsgaG91cnMsIG1pbnV0ZXMsIHNlY29uZHMgfTtcclxuICAgIH1cclxuXHJcbiAgICAvKipcclxuICAgICAqIENhbGN1bGF0ZXMgdGhlIGJ5dGUgbGVuZ3RoIG9mIGEgc3RyaW5nIHdoZW4gZW5jb2RlZCBpbiBVVEYtOC5cclxuICAgICAqIFRoaXMgaXMgdGhlIGxlbmd0aCB0aGF0IHRoZSBVSSBuZWVkcyBmb3Igc3RyaW5nIHNwbGljaW5nXHJcbiAgICAgKiBUaGlzIGZ1bmN0aW9uIHdhcyBnZW5lcmF0ZWQgYnkgQUlcclxuICAgICAqIEBwYXJhbSBzdHIgVGhlIHN0cmluZyB0byBtZWFzdXJlXHJcbiAgICAgKiBAcmV0dXJucyBUaGUgYnl0ZSBsZW5ndGggb2YgdGhlIHN0cmluZyBpbiBVVEYtOFxyXG4gICAgICovXHJcbiAgICBwdWJsaWMgc3RhdGljIGdldFV0ZjhCeXRlTGVuZ3RoKHN0cjogc3RyaW5nKTogbnVtYmVyIHtcclxuICAgICAgICBsZXQgYnl0ZUxlbmd0aCA9IDA7XHJcblxyXG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RyLmxlbmd0aDsgaSsrKSB7XHJcbiAgICAgICAgICAgIGNvbnN0IGNvZGUgPSBzdHIuY2hhckNvZGVBdChpKTtcclxuXHJcbiAgICAgICAgICAgIGlmIChjb2RlID49IDB4ZDgwMCAmJiBjb2RlIDw9IDB4ZGJmZiAmJiBpICsgMSA8IHN0ci5sZW5ndGgpIHtcclxuICAgICAgICAgICAgICAgIC8vIEhpZ2ggc3Vycm9nYXRlIGZvbGxvd2VkIGJ5IGxvdyBzdXJyb2dhdGUgKDQtYnl0ZSBVVEYtOClcclxuICAgICAgICAgICAgICAgIGNvbnN0IG5leHQgPSBzdHIuY2hhckNvZGVBdChpICsgMSk7XHJcbiAgICAgICAgICAgICAgICBpZiAobmV4dCA+PSAweGRjMDAgJiYgbmV4dCA8PSAweGRmZmYpIHtcclxuICAgICAgICAgICAgICAgICAgICBieXRlTGVuZ3RoICs9IDQ7XHJcbiAgICAgICAgICAgICAgICAgICAgaSsrOyAvLyBTa2lwIHRoZSBsb3cgc3Vycm9nYXRlXHJcbiAgICAgICAgICAgICAgICAgICAgY29udGludWU7XHJcbiAgICAgICAgICAgICAgICB9XHJcbiAgICAgICAgICAgIH1cclxuXHJcbiAgICAgICAgICAgIGlmIChjb2RlIDwgMHg4MCkgYnl0ZUxlbmd0aCArPSAxO1xyXG4gICAgICAgICAgICBlbHNlIGlmIChjb2RlIDwgMHg4MDApIGJ5dGVMZW5ndGggKz0gMjtcclxuICAgICAgICAgICAgZWxzZSBieXRlTGVuZ3RoICs9IDM7XHJcbiAgICAgICAgfVxyXG5cclxuICAgICAgICAvLyBSZXBsYWNlIGVtb2ppIHNob3J0Y29kZXMgd2l0aCAzIGJ5dGVzIGVhY2hcclxuICAgICAgICBjb25zdCBlbW9qaVNob3J0Y29kZVJlZ2V4ID0gLzpbYS16QS1aMC05XystXSs6L2c7XHJcbiAgICAgICAgY29uc3QgbWF0Y2hlcyA9IHN0ci5tYXRjaChlbW9qaVNob3J0Y29kZVJlZ2V4KTtcclxuICAgICAgICBmb3IgKGNvbnN0IG1hdGNoIG9mIG1hdGNoZXMgPz8gW10pIHtcclxuICAgICAgICAgICAgYnl0ZUxlbmd0aCAtPSBtYXRjaC5sZW5ndGg7XHJcbiAgICAgICAgICAgIGJ5dGVMZW5ndGggKz0gMztcclxuICAgICAgICB9XHJcblxyXG4gICAgICAgIHJldHVybiBieXRlTGVuZ3RoO1xyXG4gICAgfVxyXG5cclxuICAgIC8qKlxyXG4gICAgICogUmV0dXJucyBhIGNvbnNpc3RlbnQgY29sb3IgY29kZSBmb3IgYSBzdHJpbmdcclxuICAgICAqIFNhbWUgZW50aXR5IElEIHdpbGwgYWx3YXlzIHJldHVybiB0aGUgc2FtZSBjb2xvci5cclxuICAgICAqIEByZW1hcmtzIFRoaXMgZG9lcyBub3QgdXNlIHRoZSBibGFjayBjb2xvciwgc2luY2UgdGhhdCBpcyBub3QgZWFzeSB0b1xyXG4gICAgICogcmVhZCBvbiB0aGUgZGFyayBiYWNrZ3JvdW5kIG9mIHRoZSBVSSBhbmQgd2hpdGUsIHNpbmNlIHRoYXQgaXMgdGhlIGRlZmF1bHQgY29sb3JcclxuICAgICAqIEByZXR1cm5zIEEgY29sb3IgY29kZSBpbiB0aGUgZm9ybWF0IFwiwqd4XCIgd2hlcmUgeCBpcyBhIGhleCBkaWdpdCBmcm9tIDEgdG8gZVxyXG4gICAgICovXHJcbiAgICBwdWJsaWMgc3RhdGljIGdldEhhc2hlZENvbG9yKHN0cmluZzogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgICAgICBjb25zdCBjb2xvcnMgPSBbXCIxXCIsIFwiMlwiLCBcIjNcIiwgXCI0XCIsIFwiNVwiLCBcIjZcIiwgXCI3XCIsIFwiOFwiLCBcIjlcIiwgXCJhXCIsIFwiYlwiLCBcImNcIiwgXCJkXCIsIFwiZVwiXTtcclxuICAgICAgICBsZXQgaGFzaCA9IDA7XHJcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdHJpbmcubGVuZ3RoOyBpKyspIHtcclxuICAgICAgICAgICAgaGFzaCA9IChoYXNoIDw8IDUpIC0gaGFzaCArIHN0cmluZy5jaGFyQ29kZUF0KGkpO1xyXG4gICAgICAgICAgICBoYXNoID0gaGFzaCAmIGhhc2g7IC8vIENvbnZlcnQgdG8gMzJiaXQgaW50ZWdlclxyXG4gICAgICAgIH1cclxuICAgICAgICByZXR1cm4gYMKnJHtjb2xvcnNbTWF0aC5hYnMoaGFzaCkgJSBjb2xvcnMubGVuZ3RoXX1gO1xyXG4gICAgfVxyXG59XHJcblxyXG5kZWNsYXJlIGdsb2JhbCB7XHJcbiAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tdmFyXHJcbiAgICB2YXIgVGV4dFV0aWw6IE9taXQ8dHlwZW9mIF9UZXh0VXRpbCwgXCJwcm90b3R5cGVcIj47XHJcbn1cclxuZ2xvYmFsVGhpcy5UZXh0VXRpbCA9IF9UZXh0VXRpbDtcclxuIl0sIm5hbWVzIjpbIl9UZXh0VXRpbCIsInRpdGxlQ2FzZSIsInN0ciIsInRvTG93ZXJDYXNlIiwic3BsaXQiLCJtYXAiLCJ3b3JkIiwiY2hhckF0IiwidG9VcHBlckNhc2UiLCJzbGljZSIsImpvaW4iLCJmb3JtYXRQbGF5ZXJMaXN0Rm9yU2F5IiwicGxheWVyTmFtZXMiLCJsYXN0U2VwYXJhdG9yVHJhbnNsYXRpb25LZXkiLCJsZW5ndGgiLCJ0ZXh0IiwicmVzdWx0IiwiaSIsInB1c2giLCJ0cmFuc2xhdGUiLCJjb252ZXJ0U2Vjb25kc1RvQ29sb25UaW1lIiwic2Vjb25kcyIsIm1pbnV0ZXMiLCJNYXRoIiwiZmxvb3IiLCJ0b1N0cmluZyIsInNlY29uZHNMZWZ0IiwicGFkU3RhcnQiLCJjb252ZXJ0U2Vjb25kc1RvQ29sb25UaW1lV2l0aE1pbGxpc2Vjb25kcyIsIm1pbGxpc2Vjb25kcyIsInJvdW5kIiwiY29udmVydFRpY2tzVG9Db2xvblRpbWUiLCJ0aWNrcyIsInBhcnNlVGltZVN0cmluZyIsInRpbWVTdHJpbmciLCJhcmdzIiwidHlwZSIsInZhbHVlIiwiY29uc29sZSIsImVycm9yIiwiSlNPTiIsInN0cmluZ2lmeSIsInRpbWVSZWdleCIsIm1hdGNoIiwiaG91cnMiLCJwYXJzZUludCIsImdldFV0ZjhCeXRlTGVuZ3RoIiwiYnl0ZUxlbmd0aCIsImNvZGUiLCJjaGFyQ29kZUF0IiwibmV4dCIsImVtb2ppU2hvcnRjb2RlUmVnZXgiLCJtYXRjaGVzIiwiZ2V0SGFzaGVkQ29sb3IiLCJzdHJpbmciLCJjb2xvcnMiLCJoYXNoIiwiYWJzIiwiZ2xvYmFsVGhpcyIsIlRleHRVdGlsIl0sIm1hcHBpbmdzIjoiQUFFQSxNQUFNQTtJQUNGOzs7O0tBSUMsR0FDRCxPQUFjQyxVQUFVQyxHQUFXLEVBQVU7UUFDekMsT0FBT0EsSUFDRkMsV0FBVyxHQUNYQyxLQUFLLENBQUMsS0FDTkMsR0FBRyxDQUFDLENBQUNDLE9BQVNBLEtBQUtDLE1BQU0sQ0FBQyxHQUFHQyxXQUFXLEtBQUtGLEtBQUtHLEtBQUssQ0FBQyxJQUN4REMsSUFBSSxDQUFDO0lBQ2Q7SUFFQTs7OztLQUlDLEdBQ0QsT0FBY0MsdUJBQXVCQyxXQUFxQixFQUFFQywyQkFBbUMsRUFBZ0I7UUFDM0csSUFBSUQsWUFBWUUsTUFBTSxLQUFLLEdBQUcsT0FBTyxFQUFFO1FBQ3ZDLElBQUlGLFlBQVlFLE1BQU0sS0FBSyxHQUFHLE9BQU87WUFBQztnQkFBRUMsTUFBTUgsV0FBVyxDQUFDLEVBQUU7WUFBQztZQUFHO2dCQUFFRyxNQUFNO1lBQUk7U0FBRTtRQUU5RSxNQUFNQyxTQUF1QixFQUFFO1FBQy9CLElBQUssSUFBSUMsSUFBSSxHQUFHQSxJQUFJTCxZQUFZRSxNQUFNLEVBQUVHLElBQUs7WUFDekMsSUFBSUEsSUFBSSxLQUFLQSxNQUFNTCxZQUFZRSxNQUFNLEdBQUcsR0FBRztnQkFDdkNFLE9BQU9FLElBQUksQ0FBQztvQkFBRUgsTUFBTTtnQkFBSTtnQkFDeEJDLE9BQU9FLElBQUksQ0FBQztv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

export { _TextUtil as TextUtil };
