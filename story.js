// Created with Squiffy 5.1.3
// https://github.com/textadventures/squiffy

(function(){
/* jshint quotmark: single */
/* jshint evil: true */

var squiffy = {};

(function () {
    'use strict';

    squiffy.story = {};

    var initLinkHandler = function () {
        var handleLink = function (link) {
            if (link.hasClass('disabled')) return;
            var passage = link.data('passage');
            var section = link.data('section');
            var rotateAttr = link.attr('data-rotate');
            var sequenceAttr = link.attr('data-sequence');
            if (passage) {
                disableLink(link);
                squiffy.set('_turncount', squiffy.get('_turncount') + 1);
                passage = processLink(passage);
                if (passage) {
                    currentSection.append('<hr/>');
                    squiffy.story.passage(passage);
                }
                var turnPassage = '@' + squiffy.get('_turncount');
                if (turnPassage in squiffy.story.section.passages) {
                    squiffy.story.passage(turnPassage);
                }
                if ('@last' in squiffy.story.section.passages && squiffy.get('_turncount')>= squiffy.story.section.passageCount) {
                    squiffy.story.passage('@last');
                }
            }
            else if (section) {
                currentSection.append('<hr/>');
                disableLink(link);
                section = processLink(section);
                squiffy.story.go(section);
            }
            else if (rotateAttr || sequenceAttr) {
                var result = rotate(rotateAttr || sequenceAttr, rotateAttr ? link.text() : '');
                link.html(result[0].replace(/&quot;/g, '"').replace(/&#39;/g, '\''));
                var dataAttribute = rotateAttr ? 'data-rotate' : 'data-sequence';
                link.attr(dataAttribute, result[1]);
                if (!result[1]) {
                    disableLink(link);
                }
                if (link.attr('data-attribute')) {
                    squiffy.set(link.attr('data-attribute'), result[0]);
                }
                squiffy.story.save();
            }
        };

        squiffy.ui.output.on('click', 'a.squiffy-link', function () {
            handleLink(jQuery(this));
        });

        squiffy.ui.output.on('keypress', 'a.squiffy-link', function (e) {
            if (e.which !== 13) return;
            handleLink(jQuery(this));
        });

        squiffy.ui.output.on('mousedown', 'a.squiffy-link', function (event) {
            event.preventDefault();
        });
    };

    var disableLink = function (link) {
        link.addClass('disabled');
        link.attr('tabindex', -1);
    }
    
    squiffy.story.begin = function () {
        if (!squiffy.story.load()) {
            squiffy.story.go(squiffy.story.start);
        }
    };

    var processLink = function(link) {
		link = String(link);
        var sections = link.split(',');
        var first = true;
        var target = null;
        sections.forEach(function (section) {
            section = section.trim();
            if (startsWith(section, '@replace ')) {
                replaceLabel(section.substring(9));
            }
            else {
                if (first) {
                    target = section;
                }
                else {
                    setAttribute(section);
                }
            }
            first = false;
        });
        return target;
    };

    var setAttribute = function(expr) {
	expr = expr.replace(/^(\w*\s*):=(.*)$/, (match,name,value) => (name + "=" + squiffy.ui.processText(value)));
        var lhs, rhs, op, value;
        var setRegex = /^([\w]*)\s*=\s*(.*)$/;
        var setMatch = setRegex.exec(expr);
        if (setMatch) {
            lhs = setMatch[1];
            rhs = setMatch[2];
            if (isNaN(rhs)) {
				if(startsWith(rhs,"@")) rhs=squiffy.get(rhs.substring(1));
                squiffy.set(lhs, rhs);
            }
            else {
                squiffy.set(lhs, parseFloat(rhs));
            }
        }
        else {
			var incDecRegex = /^([\w]*)\s*([\+\-\*\/])=\s*(.*)$/;
            var incDecMatch = incDecRegex.exec(expr);
            if (incDecMatch) {
                lhs = incDecMatch[1];
                op = incDecMatch[2];
				rhs = incDecMatch[3];
				if(startsWith(rhs,"@")) rhs=squiffy.get(rhs.substring(1));
				rhs = parseFloat(rhs);
                value = squiffy.get(lhs);
                if (value === null) value = 0;
                if (op == '+') {
                    value += rhs;
                }
                if (op == '-') {
                    value -= rhs;
                }
				if (op == '*') {
					value *= rhs;
				}
				if (op == '/') {
					value /= rhs;
				}
                squiffy.set(lhs, value);
            }
            else {
                value = true;
                if (startsWith(expr, 'not ')) {
                    expr = expr.substring(4);
                    value = false;
                }
                squiffy.set(expr, value);
            }
        }
    };

    var replaceLabel = function(expr) {
        var regex = /^([\w]*)\s*=\s*(.*)$/;
        var match = regex.exec(expr);
        if (!match) return;
        var label = match[1];
        var text = match[2];
        if (text in squiffy.story.section.passages) {
            text = squiffy.story.section.passages[text].text;
        }
        else if (text in squiffy.story.sections) {
            text = squiffy.story.sections[text].text;
        }
        var stripParags = /^<p>(.*)<\/p>$/;
        var stripParagsMatch = stripParags.exec(text);
        if (stripParagsMatch) {
            text = stripParagsMatch[1];
        }
        var $labels = squiffy.ui.output.find('.squiffy-label-' + label);
        $labels.hide(1000, function() {
            $labels.html(squiffy.ui.processText(text));
            $labels.show(1000, function() {
                squiffy.story.save();
            });
        });
    };

    squiffy.story.go = function(section) {
        squiffy.set('_transition', null);
        newSection();
        squiffy.story.section = squiffy.story.sections[section];
        if (!squiffy.story.section) return;
        squiffy.set('_section', section);
        setSeen(section);
        var master = squiffy.story.sections[''];
        if (master) {
            squiffy.story.run(master);
            squiffy.ui.write(master.text);
        }
        squiffy.story.run(squiffy.story.section);
        // The JS might have changed which section we're in
        if (squiffy.get('_section') == section) {
            squiffy.set('_turncount', 0);
            squiffy.ui.write(squiffy.story.section.text);
            squiffy.story.save();
        }
    };

    squiffy.story.run = function(section) {
    if (section.clear) {
        squiffy.ui.clearScreen();
    }
    if (section.attributes) {
        var parts, options, processedLines = [];
        section.attributes.forEach(function(line) {
            if (parts = line.match(/^random\s*:\s*([\w,]+)\s*=\s*(.+)/i)) {
                options = parts[2].split("|");
                parts[1].split(",").forEach(function(attr) {
                    if (options.length) {
                        processedLines.push(attr + " = " + options.splice(Math.floor(Math.random() * options.length), 1)[0]);
                    } else {
                        processedLines.push("Not enough options for "+attr);
                    }
                });
            } else {
                processedLines.push(line);
            }
        });
        processAttributes(processedLines);
    }
    if (section.js) {
        section.js();
    }
};


    squiffy.story.passage = function(passageName) {
        var passage = squiffy.story.section.passages[passageName];
        var masterSection = squiffy.story.sections[''];
        if (!passage && masterSection) passage = masterSection.passages[passageName];
        if (!passage) return;
        setSeen(passageName);
        if (masterSection) {
            var masterPassage = masterSection.passages[''];
            if (masterPassage) {
                squiffy.story.run(masterPassage);
                squiffy.ui.write(masterPassage.text);
            }
        }
        var master = squiffy.story.section.passages[''];
        if (master) {
            squiffy.story.run(master);
            squiffy.ui.write(master.text);
        }
        squiffy.story.run(passage);
        squiffy.ui.write(passage.text);
        squiffy.story.save();
    };
    var processAttributes = function(attributes) {
        attributes.forEach(function (attribute) {
            if (startsWith(attribute, '@replace ')) {
                replaceLabel(attribute.substring(9));
            }
            else {
                setAttribute(attribute);
            }
        });
    };

    squiffy.story.restart = function() {
        if (squiffy.ui.settings.persist && window.localStorage) {
            var keys = Object.keys(localStorage);
            jQuery.each(keys, function (idx, key) {
                if (startsWith(key, squiffy.story.id)) {
                    localStorage.removeItem(key);
                }
            });
        }
        else {
            squiffy.storageFallback = {};
        }
        if (squiffy.ui.settings.scroll === 'element') {
            squiffy.ui.output.html('');
            squiffy.story.begin();
        }
        else {
            location.reload();
        }
    };

    squiffy.story.save = function() {
        squiffy.set('_output', squiffy.ui.output.html());
    };

    squiffy.story.load = function() {
        var output = squiffy.get('_output');
        if (!output) return false;
        squiffy.ui.output.html(output);
        currentSection = jQuery('#' + squiffy.get('_output-section'));
        squiffy.story.section = squiffy.story.sections[squiffy.get('_section')];
        var transition = squiffy.get('_transition');
        if (transition) {
            eval('(' + transition + ')()');
        }
        return true;
    };

    var setSeen = function(sectionName) {
        var seenSections = squiffy.get('_seen_sections');
        if (!seenSections) seenSections = [];
        if (seenSections.indexOf(sectionName) == -1) {
            seenSections.push(sectionName);
            squiffy.set('_seen_sections', seenSections);
        }
    };

    squiffy.story.seen = function(sectionName) {
        var seenSections = squiffy.get('_seen_sections');
        if (!seenSections) return false;
        return (seenSections.indexOf(sectionName) > -1);
    };
    
    squiffy.ui = {};

    var currentSection = null;
    var screenIsClear = true;
    var scrollPosition = 0;

    var newSection = function() {
        if (currentSection) {
            disableLink(jQuery('.squiffy-link', currentSection));
	    currentSection.find('input').each(function () {
                set ($(this).data('attribute') || this.id, this.value);
                this.disabled = true;
	    });
		currentSection.find("[contenteditable]").each(function () {
                set ($(this).data('attribute') || this.id, this.innerHTML);
                this.disabled = true;
	    });
                currentSection.find('textarea').each(function () {
                set ($(this).data('attribute') || this.id, this.value);
                this.disabled = true;
	    });

	    }

        var sectionCount = squiffy.get('_section-count') + 1;
        squiffy.set('_section-count', sectionCount);
        var id = 'squiffy-section-' + sectionCount;
        currentSection = jQuery('<div/>', {
            id: id,
        }).appendTo(squiffy.ui.output);
        squiffy.set('_output-section', id);
    };

    squiffy.ui.write = function(text) {
        screenIsClear = false;
        scrollPosition = squiffy.ui.output.height();
        currentSection.append(jQuery('<div/>').html(squiffy.ui.processText(text)));
        squiffy.ui.scrollToEnd();
    };

    squiffy.ui.clearScreen = function() {
        squiffy.ui.output.html('');
        screenIsClear = true;
        newSection();
    };

    squiffy.ui.scrollToEnd = function() {
        var scrollTo, currentScrollTop, distance, duration;
        if (squiffy.ui.settings.scroll === 'element') {
            scrollTo = squiffy.ui.output[0].scrollHeight - squiffy.ui.output.height();
            currentScrollTop = squiffy.ui.output.scrollTop();
            if (scrollTo > currentScrollTop) {
                distance = scrollTo - currentScrollTop;
                duration = distance / 0.4;
                squiffy.ui.output.stop().animate({ scrollTop: scrollTo }, duration);
            }
        }
        else {
            scrollTo = scrollPosition;
            currentScrollTop = Math.max(jQuery('body').scrollTop(), jQuery('html').scrollTop());
            if (scrollTo > currentScrollTop) {
                var maxScrollTop = jQuery(document).height() - jQuery(window).height();
                if (scrollTo > maxScrollTop) scrollTo = maxScrollTop;
                distance = scrollTo - currentScrollTop;
                duration = distance / 0.5;
                jQuery('body,html').stop().animate({ scrollTop: scrollTo }, duration);
            }
        }
    };

    squiffy.ui.processText = function(text) {
        function process(text, data) {
            var containsUnprocessedSection = false;
            var open = text.indexOf('{');
            var close;
            
            if (open > -1) {
                var nestCount = 1;
                var searchStart = open + 1;
                var finished = false;
             
                while (!finished) {
                    var nextOpen = text.indexOf('{', searchStart);
                    var nextClose = text.indexOf('}', searchStart);
         
                    if (nextClose > -1) {
                        if (nextOpen > -1 && nextOpen < nextClose) {
                            nestCount++;
                            searchStart = nextOpen + 1;
                        }
                        else {
                            nestCount--;
                            searchStart = nextClose + 1;
                            if (nestCount === 0) {
                                close = nextClose;
                                containsUnprocessedSection = true;
                                finished = true;
                            }
                        }
                    }
                    else {
                        finished = true;
                    }
                }
            }
            
            if (containsUnprocessedSection) {
                var section = text.substring(open + 1, close);
                var value = processTextCommand(section, data);
                text = text.substring(0, open) + value + process(text.substring(close + 1), data);
            }
            
            return (text);
        }

        function processTextCommand(text, data) {
            if (startsWith(text, 'if ')) {
                return processTextCommand_If(text, data);
            }
            else if (startsWith(text, 'else:')) {
                return processTextCommand_Else(text, data);
            }
            else if (startsWith(text, 'label:')) {
                return processTextCommand_Label(text, data);
            }
            else if (/^rotate[: ]/.test(text)) {
                return processTextCommand_Rotate('rotate', text, data);
            }
            else if (/^sequence[: ]/.test(text)) {
                return processTextCommand_Rotate('sequence', text, data);   
            }
            else if (text in squiffy.story.section.passages) {
                return process(squiffy.story.section.passages[text].text, data);
            }
            else if (text in squiffy.story.sections) {
                return process(squiffy.story.sections[text].text, data);
            }
			else if (startsWith(text,'@') && !startsWith(text,'@replace')) {
				processAttributes(text.substring(1).split(","));
				return "";
			}
            return squiffy.get(text);
        }

        function processTextCommand_If(section, data) {
            var command = section.substring(3);
            var colon = command.indexOf(':');
            if (colon == -1) {
                return ('{if ' + command + '}');
            }

            var text = command.substring(colon + 1);
            var condition = command.substring(0, colon);
			condition = condition.replace("<", "&lt;").replace(">", "&gt;");
            var operatorRegex = /([\w ]*)(=|&lt;=|&gt;=|&lt;&gt;|&lt;|&gt;)(.*)/;
            var match = operatorRegex.exec(condition);

            var result = false;

            if (match) {
                var lhs = squiffy.get(match[1]);
                var op = match[2];
                var rhs = match[3];

				if(startsWith(rhs,'@')) rhs=squiffy.get(rhs.substring(1));
				
                if (op == '=' && lhs == rhs) result = true;
                if (op == '&lt;&gt;' && lhs != rhs) result = true;
                if (op == '&gt;' && lhs > rhs) result = true;
                if (op == '&lt;' && lhs < rhs) result = true;
                if (op == '&gt;=' && lhs >= rhs) result = true;
                if (op == '&lt;=' && lhs <= rhs) result = true;
            }
            else {
                var checkValue = true;
                if (startsWith(condition, 'not ')) {
                    condition = condition.substring(4);
                    checkValue = false;
                }

                if (startsWith(condition, 'seen ')) {
                    result = (squiffy.story.seen(condition.substring(5)) == checkValue);
                }
                else {
                    var value = squiffy.get(condition);
                    if (value === null) value = false;
                    result = (value == checkValue);
                }
            }

            var textResult = result ? process(text, data) : '';

            data.lastIf = result;
            return textResult;
        }

        function processTextCommand_Else(section, data) {
            if (!('lastIf' in data) || data.lastIf) return '';
            var text = section.substring(5);
            return process(text, data);
        }

        function processTextCommand_Label(section, data) {
            var command = section.substring(6);
            var eq = command.indexOf('=');
            if (eq == -1) {
                return ('{label:' + command + '}');
            }

            var text = command.substring(eq + 1);
            var label = command.substring(0, eq);

            return '<span class="squiffy-label-' + label + '">' + process(text, data) + '</span>';
        }

        function processTextCommand_Rotate(type, section, data) {
            var options;
            var attribute = '';
            if (section.substring(type.length, type.length + 1) == ' ') {
                var colon = section.indexOf(':');
                if (colon == -1) {
                    return '{' + section + '}';
                }
                options = section.substring(colon + 1);
                attribute = section.substring(type.length + 1, colon);
            }
            else {
                options = section.substring(type.length + 1);
            }
            var rotation = rotate(options.replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
            if (attribute) {
                squiffy.set(attribute, rotation[0]);
            }
            return '<a class="squiffy-link" data-' + type + '="' + rotation[1] + '" data-attribute="' + attribute + '" role="link">' + rotation[0] + '</a>';
        }

        var data = {
            fulltext: text
        };
        return process(text, data);
    };

    squiffy.ui.transition = function(f) {
        squiffy.set('_transition', f.toString());
        f();
    };

    squiffy.storageFallback = {};

    squiffy.set = function(attribute, value) {
        if (typeof value === 'undefined') value = true;
        if (squiffy.ui.settings.persist && window.localStorage) {
            localStorage[squiffy.story.id + '-' + attribute] = JSON.stringify(value);
        }
        else {
            squiffy.storageFallback[attribute] = JSON.stringify(value);
        }
        squiffy.ui.settings.onSet(attribute, value);
    };

    squiffy.get = function(attribute) {
        var result;
        if (squiffy.ui.settings.persist && window.localStorage) {
            result = localStorage[squiffy.story.id + '-' + attribute];
        }
        else {
            result = squiffy.storageFallback[attribute];
        }
        if (!result) return null;
        return JSON.parse(result);
    };

    var startsWith = function(string, prefix) {
        return string.substring(0, prefix.length) === prefix;
    };

    var rotate = function(options, current) {
        var colon = options.indexOf(':');
        if (colon == -1) {
            return [options, current];
        }
        var next = options.substring(0, colon);
        var remaining = options.substring(colon + 1);
        if (current) remaining += ':' + current;
        return [next, remaining];
    };

    var methods = {
        init: function (options) {
            var settings = jQuery.extend({
                scroll: 'body',
                persist: true,
                restartPrompt: true,
                onSet: function (attribute, value) {}
            }, options);

            squiffy.ui.output = this;
            squiffy.ui.restart = jQuery(settings.restart);
            squiffy.ui.settings = settings;

            if (settings.scroll === 'element') {
                squiffy.ui.output.css('overflow-y', 'auto');
            }

            initLinkHandler();
            squiffy.story.begin();
            
            return this;
        },
        get: function (attribute) {
            return squiffy.get(attribute);
        },
        set: function (attribute, value) {
            squiffy.set(attribute, value);
        },
        restart: function () {
            if (!squiffy.ui.settings.restartPrompt || confirm('Are you sure you want to restart?')) {
                squiffy.story.restart();
            }
        }
    };

    jQuery.fn.squiffy = function (methodOrOptions) {
        if (methods[methodOrOptions]) {
            return methods[methodOrOptions]
                .apply(this, Array.prototype.slice.call(arguments, 1));
        }
        else if (typeof methodOrOptions === 'object' || ! methodOrOptions) {
            return methods.init.apply(this, arguments);
        } else {
            jQuery.error('Method ' +  methodOrOptions + ' does not exist');
        }
    };
})();

var get = squiffy.get;
var set = squiffy.set;

squiffy.story.start = '_default';
squiffy.story.id = '2372a1e103';
squiffy.story.sections = {
	'_default': {
		'text': "<!-----Example paragraphs here--------->\n<!----------\"yogurt\" is first because of a bug.---------->\n<!------- end of squiffy sets-------------->\n<p>{style_white}\n<!----Robot images------>\n{Ro}1{bot}{Ro}2{bot}{Ro}3{bot}{Ro}4{bot}{Ro}5{bot}{Ro}6{bot}{Ro}7{bot}{Ro}8{bot}{Ro}9{bot}{Ro}10{bot}{Ro}QR{bot}<br>\n<!----Robot images end---->\n{if milhour&lt;12:What did you eat for lunch and dinner yesterday? What did you eat for breakfast today?}{if milhour&gt;=12:{if milhour&lt;17:What did you eat for dinner yesterday? What did you eat for breakfast and lunch today?}}{if milhour&gt;=17:What did you eat for breakfast, lunch and dinner today?}\n{style_Handwriting}\n<strong>{label:intro=<span id=\"meals\" contenteditable=\"true\">{intro}</span>} <br><br><a class=\"squiffy-link link-section\" data-section=\"clarify\" role=\"link\" tabindex=\"0\">{healthy}</a></strong> {label:clear=<a class=\"squiffy-link link-passage\" data-passage=\"clear\" role=\"link\" tabindex=\"0\"><span title=\"clear\">&#129532;</a>} <br>\n</div>{label:Listen=&#32;}</p>\n<p><div style=\"text-align:right;\"><small><small><a class=\"squiffy-link link-section\" data-section=\"JS\" role=\"link\" tabindex=\"0\">JS</a></small></small><br></p>",
		'attributes': ["style_white=<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><div style=\"background-color:white; font-family: 'Pinyin01', 'Segoe UI Emoji', Arial;\">","style_Handwriting=<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><div style=\"color:black; font-weight:200; font-size:35px; line-height:1.086; font-family:'PrintClearly', 'Pinyin01', Arial; max-width:auto; max-height:auto; background-repeat: repeat-y; background-size: auto; background-image: url('./Handwriting2.png');\"\">","random:Breakfast = For breakfast,|At breakfast time,","random:breakfast = for breakfast|for my breakfast|at breakfast time","random:Lunch = For lunch,|At lunchtime,","random:lunch = for lunch|at lunchtime","random:verb = I had|I ate|Mom made me|Dad made me","random:drink = thin yogurt|watermelon milk|papaya milk|banana milk|soy bean milk|milk tea|apple milk|mango juice|apple juice|passion fruit juice|kiwi juice|pineapple juice|guava juice|grape juice|orange juice|lemonade|milk","random:stuff = a bowl of oatmeal with raisins and milk|a bowl of congee with sweet pork floss and boiled peanuts|steak and eggs|a steak sandwich from yesterday|a chocolate puff|an egg and cheese|a steak and eggs with cheese|eggs with cheese|fries with cheese|eggs with cheese and some papaya|a chocolate puff and some papaya|a ham, egg, and cheese sandwich|an omelet with cheese, corn, and ham|a peanut butter sandwich on wheat bread|a bowl of cheerios with milk, and omelet with cheese, and a glass of orange juice","random:stuff2 = a seaweed rice triangle with meat floss, two cartons of milk, an egg, and a guava|a hamburger on a bun with some watermelon|some fruit salad with pomelo and watermelon|a hot dog with cheese, some spinach, and some watermelon|a ham and cheese sandwich, some purple grapes, and a glass of milk|a cheese hot dog on a bun and a kiwi|fried salmon with fries and spinach|some dumplings with cabbage on the side, and green grapes for dessert|curry with fried chicken on rice|a bowl of beef noodle soup|turkey rice with spinach, carrots and beans. Dessert was chocolate ice cream|a bowl of miso soup with tofu and seaweed|a bowl of fish ball and daikon soup|a beef and cheese sandwich on toast|a ham and cheese sandwich on toast|salmon sushi, bok choi, and banana ice cream for dessert","random:stuff3 = a turkey rice bento with spinach, fried tofu, and edamame beans|a hamburger on a bun with cheese, french fries, orange juice, and corn chowder|cold noodle salad with sesame dressing, tofu and cabbage|a big pot of soup with lots of stuff, like pork, cabbage, spinach, carrot, corn, tofu, and Taiwanese tempura|a braised pork bento with brown rice, some carrot egg, cabbage, and fried Taiwanese tempura|spaghetti with beef and broccoli. We had yogurt with kiwi and banana for dessert","intro1 := {verb} {stuff3} for dinner last night. {Breakfast} {verb} {stuff}. I drank a cup of {drink}. {verb} {stuff2} {lunch}.","intro2 := For dinner last night, {verb} {stuff3}. {verb} {stuff} {breakfast}. I had a glass of {drink}. {Lunch} {verb} {stuff2}.","intro3 := Dinner last night was {stuff3}. My breakfast was {stuff}, and lunch was {stuff2}. I had a little {drink} after school.","intro4 := Last night's dinner was {stuff2}. Breakfast this morning was {stuff}. Everyone had a cup of {drink}. We had a late lunch. I got {stuff3}.","random:intro = @intro1|@intro2|@intro3|@intro4","random:healthy = Is that healthy?|Is that healthy enough?|Do I eat healthy?|How healthy is that?|Is this a healthy day?","VOCAB = zongzi, yogurt, bacon, banana, beans, beef, bok, braised, bread, broccoli, brown, bun, butter, cabbage, cake, carrot, cheerios, cheese, chicken, chips, chocolate, chowder, congee, corn, cream, cucumber, cupcake, curry, hot dog, dumplings, egg, eggplant, fish, fried, fries, goat, grape, gravy, guava, ham, hamburger, honey, instant, juice, ketchup, kiwi, lemon, lemonade, lettuce, mango, milk, miso, mutton, noodle, oatmeal, omelet(te), orange, pancake, papaya, passion fruit, pasta, peach, peanut, pie, pineapple, pizza, plum, pomelo, pork, potato(es), puff, pumpkin, purple, rice, salmon, sandwich, seaweed, soup, spaghetti, spinach, squid, steak, sticky, sushi, tempura, toast, tofu, tomato, turkey, walnut, watermelon, wheat, yoghurt, three, four, five, six, seven, eight, nine, ten, -s of,","Ro = <img src=\"Robot","bot = .png\" width=\"63\" height=\"64\">"],
		'js': function() {
			//https://textadventures.co.uk/submit/submitfile/mcabqlxpq0acb_rh4p2a5w
			set("milhour", new Date().getHours());
		},
		'passages': {
			'clear': {
				'text': "",
				'attributes': ["@replace intro=<p><span id=\"meals\" contenteditable=\"true\">My name is .</span></p>","@replace clear=<p><a class=\"squiffy-link link-passage\" data-passage=\"clear\" role=\"link\" tabindex=\"0\">&#129532;</a></p>"],
			},
		},
	},
	'clarify': {
		'text': "",
		'attributes': ["@replace Listen=<p><a class=\"squiffy-link link-passage\" data-passage=\"Listen\" role=\"link\" tabindex=\"0\">&#128226;Listen.&#128226;</a></p>"],
		'js': function() {
			squiffy.set("Listen", squiffy.get("meals"));
			var meals = squiffy.get("meals")
			.replace(/[.,]/g, "")
			.replace(/(\r\n|\n|\r)/gm, "")
			    .replace(/hot dog/gi, "dog")
			.replace(/three (\w+) of (\w+)/gi, "$2 $2 $2")
			.replace(/three (\w*)s/gi, "$1 $1 $1")
			.replace(/four (\w+) of (\w+)/gi, "$2 $2 $2 $2")
			.replace(/four (\w*)s/gi, "$1 $1 $1 $1")
			.replace(/five (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2")
			.replace(/five (\w*)s/gi, "$1 $1 $1 $1 $1")
			.replace(/six (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2 $2")
			.replace(/six (\w*)s/gi, "$1 $1 $1 $1 $1 $1")
			.replace(/seven (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2 $2 $2")
			.replace(/seven (\w*)s/gi, "$1 $1 $1 $1 $1 $1 $1")
			.replace(/eight (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2 $2 $2 $2")
			.replace(/eight (\w*)s/gi, "$1 $1 $1 $1 $1 $1 $1 $1")
			.replace(/nine (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2 $2 $2 $2 $2")
			.replace(/nine (\w*)s/gi, "$1 $1 $1 $1 $1 $1 $1 $1 $1")
			.replace(/ten (\w+) of (\w+)/gi, "$2 $2 $2 $2 $2 $2 $2 $2 $2 $2")
			.replace(/ten (\w*)s/gi, "$1 $1 $1 $1 $1 $1 $1 $1 $1")
			.replace(/turnip pancake|turnip cake|daikon cake|daikon pancake/gi, "luobogao")
			.replace(/pig foot|pork foot/gi, "pigfoot")
			.replace(/oyster omelette|oyster omelet/gi, "oysteromelet")
			.replace(/cheese steak/gi, "cheesesteak")
			.replace(/\bburger/gi, "hamburger")
			.replace(/cheeseburger/gi, "cheese hamburger")
			.replace(/pig feet|pork feet/gi, "pigfeet")
			.replace(/apple pie/gi, "applepie")
			.replace(/pumpkin pie/gi, "pumpkinpie")
			.replace(/banana cream pie/gi, "bananapie")
			.replace(/chicken pot pie/gi, "chickenpie")
			.replace(/chocolate cake/gi, "cocoa cake")
			.replace(/chocolate ice cream/gi, "cocoa ice cream")
			.replace(/chocolate cookie/gi, "cocoa cookie")
			.replace(/hot cocoa/gi, "hot chocolate")
			.replace(/bag of cheetos/gi,"cheetosbag")
			.replace(/turkey rice/gi, "turkey gravy rice")
			.replace(/a lot of/gi, "lots of")
			.replace(/candy bar/gi, "chocolate")
			.replace(/rice dumpling/gi, "zongzi")
			.replace(/soy milk|soy bean milk|soybean milk/gi, "soymilk")
			.replace(/tomato sauce|spaghetti sauce/gi, "tomatosauce")
			.replace(/black sugar/gi, "blacksugar")
			.replace(/black sugar soup/gi, "blacksugar blacksugar blacksugar")
			.replace(/ sugar\b/gi, " sugars")
			.replace(/sweet soup/gi, "sugars sugars sugars")
			.replace(/sweet/gi, "sugars")
			.replace(/star fruit/gi, "starfruit")
			.replace(/fish ball/gi, "fishball")
			.replace(/taro balls|taro ball/gi, "taroball")
			.replace(/soy sauce/gi, "soysauce")
			.replace(/meat floss|rousong|pork floss/gi, "meatfloss")
			.replace(/sesame dressing/gi, "sesamedressing")
			.replace(/mayo(?!n)/gi, "mayonnaise")
			;
			squiffy.set("meals", meals);
			squiffy.story.go("foods");
		},
		'passages': {
		},
	},
	'foods': {
		'text': "",
		'attributes': ["loops+=1"],
		'js': function() {
			var loops = squiffy.get("loops");
			let food = squiffy.get("meals").toLowerCase();
			var indivWords = food.split(' ').length;
			var word = food.split(' ')[loops-1];
			var wordInstances = new RegExp(word, "g");
			var count = food.match(wordInstances).length;
			squiffy.set(word, count);
			if (indivWords != loops){squiffy.story.go("foods")}
			else {squiffy.set("loops", 0); squiffy.story.go("collective")};
			
		},
		'passages': {
		},
	},
	'collective': {
		'text': "",
		'attributes': ["loops+=1"],
		'js': function() {
			var loops = squiffy.get("loops");
			var food = squiffy.get("meals").toLowerCase() + " plates of bowls of cups of ";
			var unit = food;
			var collectives = unit.split(/[elpgnt]s of/).length-1;
			var unit = unit.split(/[elpgnt]s of/)[loops].split(' ')[1];
			squiffy.set(unit, squiffy.get(unit) + 1);
			if (collectives != loops){squiffy.story.go("collective")}
			else {squiffy.set("loops", 0); squiffy.story.go("nutrition facts")};
		},
		'passages': {
		},
	},
	'nutrition facts': {
		'text': "",
		'js': function() {
			var vocab = squiffy.get("VOCAB");
			var vitaminA = 0;
			var vitaminB = 0;
			var vitaminC = 0;
			var vitaminE = 0;
			var calcium = 0;
			var iron = 0;
			var potassium = 0;
			var protein = 0;
			var fiber = 0;
			var fat = 0;
			var sodium = 0;
			var carbs = 0;
			var sugar = 0;
			
			var lemonade = squiffy.get("lemonade");
			squiffy.set("honey", squiffy.get("honey") + lemonade);
			squiffy.set("lemon", squiffy.get("lemon") + lemonade);
			var sushi = squiffy.get("sushi");
			squiffy.set("seaweed", squiffy.get("seaweed") + sushi);
			squiffy.set("rice", squiffy.get("rice") + sushi);
			    
			var congee = squiffy.get("congee");
			var rice = squiffy.get("rice") + congee;
			var soup = squiffy.get("soup") + congee;
			squiffy.set("rice", rice);
			squiffy.set("soup", soup);
			var cheesesteak = squiffy.get("cheesesteak");
			var vocab = vocab + ", " + "cheesesteak";
			squiffy.set("cheese", squiffy.get("cheese") + cheesesteak * 3);
			squiffy.set("steak", squiffy.get("steak") + cheesesteak);
			squiffy.set("bun", squiffy.get("bun") + cheesesteak);
			var fat = fat + cheesesteak * 28;
			
			var miso = get("miso");
			var vitaminA = vitaminA + miso * 0;
			var vitaminB = vitaminB + miso * 0;
			var vitaminC = vitaminC + miso * 0.0; 
			var vitaminE = vitaminE + miso * 0.82;
			var calcium = calcium + miso * 8;
			var iron = iron + miso * 0.3;
			var potassium = potassium + miso * 62;
			var protein = protein + miso * 1.9;
			var fiber = fiber + miso * 0.8;
			var carbs = carbs + miso * 6.0;
			var sugar = sugar + miso * 3.2;
			
			var soup = squiffy.get("soup");
			var fat = fat + soup * 18;
			var sodium = sodium + soup * 748;
			var cream = squiffy.get("cream");
			var vitaminA = vitaminA + cream * 0;
			var vitaminB = vitaminB + cream * 0.22;
			var vitaminC = vitaminC + cream * 0.0;
			var vitaminE = vitaminE + cream * 0.10;
			var calcium = calcium + cream * 46;
			var iron = iron + cream * 0.1;
			var potassium = potassium + cream * 163;
			var protein = protein + cream * 1.8;
			var fiber = fiber + cream * 0;
			var fat = fat + cream * 6.4;
			var sodium = sodium + cream * 71;
			var carbs = carbs + cream * 15.8;
			var sugar = sugar + cream * 11.3;
			
			var chocolate = squiffy.get("chocolate");
			var vitaminA = vitaminA + chocolate * 23;
			var vitaminB = vitaminB + chocolate * 0;
			var vitaminC = vitaminC + chocolate * 62.5; 
			var vitaminE = vitaminE + chocolate * 0.26;
			var calcium = calcium + chocolate * 84.7;
			var iron = iron + chocolate * 1.5;
			var potassium = potassium + chocolate * 154.9;
			var protein = protein + chocolate * 3;
			var fiber = fiber + chocolate * 1;
			var fat = fat + chocolate * 13;
			var sodium = sodium + chocolate * 35;
			var carbs = carbs + chocolate * 25;
			var sugar = sugar + chocolate * 20;
			
			var nougat = squiffy.get("nougat");
			var vocab = vocab + ", " + "nougat";
			var vitaminA = vitaminA + nougat * 35;
			var vitaminB = vitaminB + nougat * 0.00;
			var vitaminC = vitaminC + nougat * 0;
			var vitaminE = vitaminE + nougat * 2.10;
			var calcium = calcium + nougat * 26;
			var iron = iron + nougat * 0.8;
			var potassium = potassium + nougat * 296;
			var protein = protein + nougat * 9.7;
			var fiber = fiber + nougat * 3.3;
			var fat = fat + nougat * 21.7;
			var sodium = sodium + nougat * 316;
			var carbs = carbs + nougat * 60.8;
			var sugar = sugar + nougat * 22.8;
			
			var grapes = squiffy.get("grapes");
			var grape = squiffy.get("grape");
			    if (grape > 0){var grapes = grapes + grape * 1};
			var vitaminA = vitaminA + grapes * 0;
			var vitaminB = vitaminB + grapes * 0;
			var vitaminC = vitaminC + grapes * 1.2; 
			var vitaminE = vitaminE + grapes * 0.17;
			var calcium = calcium + grapes * 2;
			var iron = iron + grapes * 0.1;
			var potassium = potassium + grapes * 161;
			var protein = protein + grapes * 0.3;
			var fiber = fiber + grapes * 0.3;
			var fat = fat + grapes * 0.1;
			var sodium = sodium + grapes * 1;
			var carbs = carbs + grapes * 11.5;
			var sugar = sugar + grapes * 15;
			
			var green = squiffy.get("green");
			    if (green > 0){
			var vitaminA = vitaminA + grapes * 380;
			var vitaminC = vitaminC + grapes * 1.2; 
			var vitaminE = vitaminE + grapes * 0.11;
			var calcium = calcium + grapes * 3;
			var iron = iron + grapes * 0.4;
			var potassium = potassium + grapes * 113;
			var protein = protein + grapes * 0.1;
			var fiber = fiber + grapes * 0.3;
			var sodium = sodium + grapes * 3;
			var carbs = carbs + grapes * 1;
			var sugar = sugar + grapes * 0;
			}
			var purple = squiffy.get("purple");
			    if (purple > 0){
			var vitaminA = vitaminA + grapes * 12;
			var vitaminC = vitaminC + grapes * 0.7; 
			var vitaminE = vitaminE + grapes * 0.03;
			var calcium = calcium + grapes * 2;
			var iron = iron + grapes * 0.3;
			var sodium = sodium + grapes * 1;
			var sugar = sugar + grapes * 0;
			}
			
			var orange = squiffy.get("orange");
			var oranges = squiffy.get("oranges");
			    if (oranges > 0){var orange = orange + oranges *2};
			var vitaminA = vitaminA + orange * 23;
			var vitaminB = vitaminB + orange * 0;
			var vitaminC = vitaminC + orange * 62.5; 
			var vitaminE = vitaminE + orange * 0.26;
			var calcium = calcium + orange * 39;
			var iron = iron + orange * 0.2;
			var potassium = potassium + orange * 164;
			var protein = protein + orange * 0.9;
			var fiber = fiber + orange * 2.2;
			var fat = fat + orange * 0.2;
			var sodium = sodium + orange * 3;
			var carbs = carbs + orange * 12.4;
			var sugar = sugar + orange * 10.0;
			
			var steak = squiffy.get("steak");
			var beef = squiffy.get("beef");
			    if (beef > 0){var steak = steak + beef * 1};
			var vitaminA = vitaminA + steak * 5;
			var vitaminB = vitaminB + steak * 0.93;
			var vitaminC = vitaminC + steak * 0;
			var vitaminE = vitaminE + steak * 0;
			var calcium = calcium + steak * 4;
			var iron = iron + steak * 1.5;
			var potassium = potassium + steak * 267;
			var protein = protein + steak * 14;
			var fiber = fiber + steak * 0;
			var fat = fat + steak * 8;
			var sodium = sodium + steak * 300;
			var carbs = carbs + steak * 0;
			var sugar = sugar + steak * 0;
			
			var goat = squiffy.get("goat");
			var mutton = squiffy.get("mutton");
			     if (mutton > 0){var goat = goat + mutton * 1};
			var vitaminA = vitaminA + goat * 46;
			var vitaminB = vitaminB + goat * 0.74;
			var vitaminC = vitaminC + goat * 0.5;
			var vitaminE = vitaminE + goat * 0.33;
			var calcium = calcium + goat * 8;
			var iron = iron + goat * 1.0;
			var potassium = potassium + goat * 150;
			var protein = protein + goat * 13.2;
			var fiber = fiber + goat * 0;
			var fat = fat + goat * 5.6;
			var sodium = sodium + goat * 53;
			var carbs = carbs + goat * 2.2;
			var sugar = sugar + goat * 0.0;
			
			var chicken = squiffy.get("chicken");
			var vitaminA = vitaminA + chicken * 54;
			var vitaminB = vitaminB + chicken * 0.10;
			var vitaminC = vitaminC + chicken * 16.8;
			var vitaminE = vitaminE + chicken * 0.21;
			var calcium = calcium + chicken * 3;
			var iron = iron + chicken * 0.7;
			var potassium = potassium + chicken * 140;
			var protein = protein + chicken * 14.8;
			var fiber = fiber + chicken * 0;
			var fat = fat + chicken * 9.2;
			var sodium = sodium + chicken * 127;
			var carbs = carbs + chicken * 2.3;
			var sugar = sugar + chicken * 0;
			
			  var wings = squiffy.get("wings");
			var vocab = vocab + ", " + "wings";
			var vitaminA = vitaminA + wings * 400;
			var vitaminB = vitaminB + wings * 0.68;
			var vitaminC = vitaminC + wings * 5.1;
			var vitaminE = vitaminE + wings * 0.88;
			var calcium = calcium + wings * 24;
			var iron = iron + wings * 1.5;
			var potassium = potassium + wings * 398;
			var protein = protein + wings * 38.9;
			var fiber = fiber + wings * 0;
			var fat = fat + wings * 35.9;
			var sodium = sodium + wings * 187;
			var carbs = carbs + wings * 0.0;
			var sugar = sugar + wings * 0;
			
			var turkey = squiffy.get("turkey");
			var vitaminA = vitaminA + turkey * 63;
			var vitaminB = vitaminB + turkey * 0.79;
			var vitaminC = vitaminC + turkey * 0.8;
			var vitaminE = vitaminE + turkey * 0.07;
			var calcium = calcium + turkey * 2;
			var iron = iron + turkey * 0.7;
			var potassium = potassium + turkey * 235;
			var protein = protein + turkey * 13.7;
			var fiber = fiber + turkey * 0;
			var fat = fat + turkey * 3.6;
			var sodium = sodium + turkey * 133;
			var carbs = carbs + turkey * 0.0;
			var sugar = sugar + turkey * 0;
			
			var bacon = squiffy.get("bacon");
			var vitaminA = vitaminA + bacon * 62;
			var vitaminB = vitaminB + bacon * 0.73;
			var vitaminC = vitaminC + bacon * 45.1;
			var vitaminE = vitaminE + bacon * 0.35;
			var calcium = calcium + bacon * 3;
			var iron = iron + bacon * 0.5;
			var potassium = potassium + bacon * 209;
			var protein = protein + bacon * 13.5;
			var fiber = fiber + bacon * 0;
			var fat = fat + bacon * 35.6;
			var sodium = sodium + bacon * 610;
			var carbs = carbs + bacon * 0.0;
			var sugar = sugar + bacon * 1.4;
			
			var egg = squiffy.get("egg");
			var eggs = squiffy.get("eggs");
			var omelet = squiffy.get("omelet");
			var omelette = squiffy.get("omelette");
			    if (eggs > 0){var egg = egg + eggs * 2};
			    if (omelet > 0){var egg = egg + omelet * 2};
			    if (omelette > 0){var egg = egg + omelette * 2};
			var vitaminA = vitaminA + egg * 304;
			var vitaminB = vitaminB + egg * 0.44;
			var vitaminC = vitaminC + egg * 0.6;
			var vitaminE = vitaminE + egg * 0.98;
			var calcium = calcium + egg * 29;
			var iron = iron + egg * 1.9;
			var potassium = potassium + egg * 135;
			var protein = protein + egg * 6.9;
			var fiber = fiber + egg * 0;
			var fat = fat + egg * 4.9;
			var sodium = sodium + egg * 75;
			var carbs = carbs + egg * 0.9;
			var sugar = sugar + egg * 0.2;
			
			var ham = squiffy.get("ham");
			var vitaminA = vitaminA + ham * 239;
			var vitaminB = vitaminB + ham * 0.25;
			var vitaminC = vitaminC + ham * 19.2;
			var vitaminE = vitaminE + ham * 0.37;
			var calcium = calcium + ham * 10;
			var iron = iron + ham * 0.4;
			var potassium = potassium + ham * 76;
			var protein = protein + ham * 4.5;
			var fiber = fiber + ham * 0;
			var fat = fat + ham * 1.3;
			var sodium = sodium + ham * 272;
			var carbs = carbs + ham * 2.4;
			var sugar = sugar + ham * 0.6;
			
			var pork = squiffy.get("pork");
			var vitaminA = vitaminA + pork * 13;
			var vitaminB = vitaminB + pork * 0.60;
			var vitaminC = vitaminC + pork * 0.7; 
			var vitaminE = vitaminE + pork * 0.21;
			var calcium = calcium + pork * 3;
			var iron = iron + pork * 0.9;
			var potassium = potassium + pork * 229;
			var protein = protein + pork * 13.1;
			var fiber = fiber + pork * 0;
			var fat = fat + pork * 3.3;
			var sodium = sodium + pork * 34;
			var carbs = carbs + pork * 0.0;
			var sugar = sugar + pork * 0;
			
			var meatfloss = squiffy.get("meatfloss");
			var vocab = vocab + ", " + "meat floss";
			var vitaminA = vitaminA + meatfloss * 12;
			var vitaminB = vitaminB + meatfloss * 0.11;
			var vitaminC = vitaminC + meatfloss * 0;
			var vitaminE = vitaminE + meatfloss * 0.23;
			var calcium = calcium + meatfloss * 23;
			var iron = iron + meatfloss * 0.9;
			var potassium = potassium + meatfloss * 143;
			var protein = protein + meatfloss * 8.3;
			var fiber = fiber + meatfloss * 0;
			var fat = fat + meatfloss * 7.1;
			var sodium = sodium + meatfloss * 367;
			var carbs = carbs + meatfloss * 7.9;
			var sugar = sugar + meatfloss * 6.3;
			
			var pigfoot = squiffy.get("pigfoot");
			var vocab = vocab + ", " + "pig foot/feet";
			var pigfeet = squiffy.get("pigfeet");
			     if (pigfeet > 0){var pigfoot = pigfoot + pigfeet * 2};
			var vitaminA = vitaminA + pigfoot * 64;
			var vitaminB = vitaminB + pigfoot * 0.71;
			var vitaminC = vitaminC + pigfoot * 0.8;
			var vitaminE = vitaminE + pigfoot * 0.75;
			var calcium = calcium + pigfoot * 26;
			var iron = iron + pigfoot * 2.3;
			var potassium = potassium + pigfoot * 718;
			var protein = protein + pigfoot * 73.3;
			var fiber = fiber + pigfoot * 0;
			var fat = fat + pigfoot * 87.2;
			var sodium = sodium + pigfoot * 259;
			var carbs = carbs + pigfoot * 0.0;
			var sugar = sugar + pigfoot * 0.0;
			
			var rib = squiffy.get("rib");
			var vocab = vocab + ", " + "rib";
			var ribs = squiffy.get("ribs");
			     if (ribs > 0){var rib = rib + ribs * 2};
			var vitaminA = vitaminA + rib * 162;
			var vitaminB = vitaminB + rib * 4.98;
			var vitaminC = vitaminC + rib * 3.0;
			var vitaminE = vitaminE + rib * 1.74;
			var calcium = calcium + rib * 246;
			var iron = iron + rib * 7.8;
			var potassium = potassium + rib * 1764;
			var protein = protein + rib * 107.4;
			var fiber = fiber + rib * 0;
			var fat = fat + rib * 76.2;
			var sodium = sodium + rib * 582;
			var carbs = carbs + rib * 0.0;
			var sugar = sugar + rib * 0;
			
			var bratwurst = squiffy.get("bratwurst");
			var vocab = vocab + ", " + "bratwurst";
			var bratwursts = squiffy.get("bratwursts");
			     if (bratwursts > 0){var bratwurst = bratwurst + bratwursts * 2};
			var vitaminA = vitaminA + bratwurst * 14;
			var vitaminB = vitaminB + bratwurst * 0.32;
			var vitaminC = vitaminC + bratwurst * 33.0;
			var vitaminE = vitaminE + bratwurst * 0.17;
			var calcium = calcium + bratwurst * 9;
			var iron = iron + bratwurst * 0.5;
			var potassium = potassium + bratwurst * 101;
			var protein = protein + bratwurst * 8.0;
			var fiber = fiber + bratwurst * 0.7;
			var fat = fat + bratwurst * 10.7;
			var sodium = sodium + bratwurst * 274;
			var carbs = carbs + bratwurst * 2.3;
			var sugar = sugar + bratwurst * 0.8;
			
			var fish = squiffy.get("fish");
			var vitaminA = vitaminA + fish * 76;
			var vitaminB = vitaminB + fish * 0.98;
			var vitaminC = vitaminC + fish * 1.1; 
			var vitaminE = vitaminE + fish * 1.70;
			var calcium = calcium + fish * 19;
			var iron = iron + fish * 0.4;
			var potassium = potassium + fish * 312;
			var protein = protein + fish * 14.4;
			var fiber = fiber + fish * 0;
			var fat = fat + fish * 17.5;
			var sodium = sodium + fish * 87;
			var carbs = carbs + fish * 0.0;
			var sugar = sugar + fish * 0.0;
			
			var fishball = squiffy.get("fishball");
			var vocab = vocab + ", " + "fish ball";
			var fishballs = squiffy.get("fishballs");
			     if (fishballs > 0){var fishball = fishball + fishballs * 1.2};
			var vitaminA = vitaminA + fishball * 16;
			var vitaminB = vitaminB + fishball * 2.15;
			var vitaminC = vitaminC + fishball * 0.0;
			var vitaminE = vitaminE + fishball * 1.34;
			var calcium = calcium + fishball * 158;
			var iron = iron + fishball * 1.2;
			var potassium = potassium + fishball * 179;
			var protein = protein + fishball * 16.4;
			var fiber = fiber + fishball * 1.8;
			var fat = fat + fishball * 14.3;
			var sodium = sodium + fishball * 661;
			var carbs = carbs + fishball * 13.2;
			var sugar = sugar + fishball * 2.4;
			var salmon = squiffy.get("salmon");
			var vitaminA = vitaminA + salmon * 133;
			var vitaminB = vitaminB + salmon * 2.44;
			var vitaminC = vitaminC + salmon * 1.8;
			var vitaminE = vitaminE + salmon * 0.73;
			var calcium = calcium + salmon * 5;
			var iron = iron + salmon * 0.0;
			var potassium = potassium + salmon * 286;
			var protein = protein + salmon * 15.8;
			var fiber = fiber + salmon * 0;
			var fat = fat + salmon * 3.9;
			var sodium = sodium + salmon * 47;
			var carbs = carbs + salmon * 0.0;
			var sugar = sugar + salmon * 0;
			
			var squid = squiffy.get("squid");
			var vitaminA = vitaminA + squid * 5;
			var vitaminB = vitaminB + squid * 1.20;
			var vitaminC = vitaminC + squid * 0; 
			var vitaminE = vitaminE + squid * 0.83;
			var calcium = calcium + squid * 20;
			var iron = iron + squid * 0.3;
			var potassium = potassium + squid * 90;
			var protein = protein + squid * 10.2;
			var fiber = fiber + squid * 0;
			var fat = fat + squid * 0.3;
			var sodium = sodium + squid * 288;
			var carbs = carbs + squid * 12.5;
			var sugar = sugar + squid * 0;
			
			var oyster = squiffy.get("oyster");
			var vocab = vocab + ", " + "oyster";
			var oysters = squiffy.get("oysters");
			     if (oysters > 0){var oyster = oyster + oysters * 1};
			var vitaminA = vitaminA + oyster * 487;
			var vitaminB = vitaminB + oyster * 0;
			var vitaminC = vitaminC + oyster * 12.8;
			var vitaminE = vitaminE + oyster * 0.9;
			var calcium = calcium + oyster * 16.0;
			var iron = iron + oyster * 9.2;
			var potassium = potassium + oyster * 302;
			var protein = protein + oyster * 18.9;
			var fiber = fiber + oyster * 0.0;
			var fat = fat + oyster * 4.6;
			var sodium = sodium + oyster * 212;
			var carbs = carbs + oyster * 9.9;
			var sugar = sugar + oyster * 0.0;
			
			var oysteromelet = squiffy.get("oysteromelet");
			var vitaminA = vitaminA + oysteromelet * 453;
			var vitaminB = vitaminB + oysteromelet * 4.25;
			var vitaminC = vitaminC + oysteromelet * 0.0;
			var vitaminE = vitaminE + oysteromelet * 1.79;
			var calcium = calcium + oysteromelet * 71;
			var iron = iron + oysteromelet * 6.7;
			var potassium = potassium + oysteromelet * 209;
			var protein = protein + oysteromelet * 11.3;
			var fiber = fiber + oysteromelet * 1.1;
			var fat = fat + oysteromelet * 23.9;
			var sodium = sodium + oysteromelet * 1102;
			var carbs = carbs + oysteromelet * 45.3;
			var sugar = sugar + oysteromelet * 0.7;
			
			var tilapia = squiffy.get("tilapia");
			var vocab = vocab + ", " + "tilapia";
			var vitaminA = vitaminA + tilapia * 0.0;
			var vitaminB = vitaminB + tilapia * 1.9;
			var vitaminC = vitaminC + tilapia * 0.0;
			var vitaminE = vitaminE + tilapia * 0.8;
			var calcium = calcium + tilapia * 14.0;
			var iron = iron + tilapia * 0.7;
			var potassium = potassium + tilapia * 380;
			var protein = protein + tilapia * 26.1;
			var fiber = fiber + tilapia * 0.0;
			var fat = fat + tilapia * 2.7;
			var sodium = sodium + tilapia * 56.0;
			var carbs = carbs + tilapia * 0.0;
			var sugar = sugar + tilapia * 0.0;
			
			var shrimp = squiffy.get("shrimp");
			var vocab = vocab + ", " + "shrimp";
			var vitaminA = vitaminA + shrimp * 63.0;
			var vitaminB = vitaminB + shrimp * 0.4;
			var vitaminC = vitaminC + shrimp * 0.6;
			var vitaminE = vitaminE + shrimp * 0.4;
			var calcium = calcium + shrimp * 10.9;
			var iron = iron + shrimp * 0.9;
			var potassium = potassium + shrimp * 51.0;
			var protein = protein + shrimp * 5.9;
			var fiber = fiber + shrimp * 0.0;
			var fat = fat + shrimp * 0.3;
			var sodium = sodium + shrimp * 62.7;
			var carbs = carbs + shrimp * 0.0;
			var sugar = sugar + shrimp * 0.0;
			
			var braised = squiffy.get("braised");
			var gravy = squiffy.get("gravy");
			    if (gravy > 0){var braised = braised + gravy * 1};
			var vitaminA = vitaminA + braised * 6;
			var vitaminB = vitaminB + braised * 0.04;
			var vitaminC = vitaminC + braised * 2; 
			var vitaminE = vitaminE + braised * 0.02;
			var calcium = calcium + braised * 64;
			var iron = iron + braised * 1.5;
			var potassium = potassium + braised * 676;
			var protein = protein + braised * 14;
			var fiber = fiber + braised * 0;
			var fat = fat + braised * 31.7;
			var sodium = sodium + braised * 999;
			var carbs = carbs + braised * 10;
			var sugar = sugar + braised * 4.1;
			
			var hamburger = squiffy.get("hamburger");
			var vitaminA = vitaminA + hamburger * 73;
			var vitaminB = vitaminB + hamburger * 2.45;
			var vitaminC = vitaminC + hamburger * 0.3;
			var vitaminE = vitaminE + hamburger * 0.76;
			var calcium = calcium + hamburger * 14;
			var iron = iron + hamburger * 2.0;
			var potassium = potassium + hamburger * 197;
			var protein = protein + hamburger * 14.4;
			var fiber = fiber + hamburger * 1.5;
			var fat = fat + hamburger * 18.5;
			var sodium = sodium + hamburger * 302;
			var carbs = carbs + hamburger * 6.3;
			var sugar = sugar + hamburger * 0.0;
			
			var dog = squiffy.get("dog");
			var dogs = squiffy.get("dogs");
			    if (dogs > 0){var dog = dog + dogs * 2};
			var vitaminA = vitaminA + dog * 22;
			var vitaminB = vitaminB + dog * 0.14;
			var vitaminC = vitaminC + dog * 12.3;
			var vitaminE = vitaminE + dog * 0.11;
			var calcium = calcium + dog * 4;
			var iron = iron + dog * 0.4;
			var potassium = potassium + dog * 39;
			var protein = protein + dog * 3.6;
			var fiber = fiber + dog * 0;
			var fat = fat + dog * 4.9;
			var sodium = sodium + dog * 164;
			var carbs = carbs + dog * 2.8;
			var sugar = sugar + dog * 0.8;
			
			var dumplings = squiffy.get("dumplings");
			var dumpling = squiffy.get("dumpling");
			    if (dumpling > 0){var dumplings = dumpling + dumplings / 10};
			var vitaminA = vitaminA + dumplings * 5;
			var vitaminB = vitaminB + dumplings * 0.66;
			var vitaminC = vitaminC + dumplings * 0;
			var vitaminE = vitaminE + dumplings * 1.57;
			var calcium = calcium + dumplings * 29;
			var iron = iron + dumplings * 1.0;
			var potassium = potassium + dumplings * 256;
			var protein = protein + dumplings * 13.0;
			var fiber = fiber + dumplings * 1.4;
			var fat = fat + dumplings * 15.5;
			var sodium = sodium + dumplings * 715;
			var carbs = carbs + dumplings * 35.4;
			var sugar = sugar + dumplings * 0;
			
			var zongzi = squiffy.get("zongzi");
			var vitaminA = vitaminA + zongzi * 154;
			var vitaminB = vitaminB + zongzi * 0.40;
			var vitaminC = vitaminC + zongzi * 0.0;
			var vitaminE = vitaminE + zongzi * 0.94;
			var calcium = calcium + zongzi * 16;
			var iron = iron + zongzi * 2.6;
			var potassium = potassium + zongzi * 212;
			var protein = protein + zongzi * 16.4;
			var fiber = fiber + zongzi * 1.2;
			var fat = fat + zongzi * 17.6;
			var sodium = sodium + zongzi * 686;
			var carbs = carbs + zongzi * 61.4;
			var sugar = sugar + zongzi * 0;
			
			var stickers = squiffy.get("stickers");
			var vocab = vocab + ", " + "stickers";
			var vitaminA = vitaminA + stickers * 10;
			var vitaminB = vitaminB + stickers * 0.10;
			var vitaminC = vitaminC + stickers * 0.0;
			var vitaminE = vitaminE + stickers * 1.75;
			var calcium = calcium + stickers * 9;
			var iron = iron + stickers * 0.7;
			var potassium = potassium + stickers * 116;
			var protein = protein + stickers * 7.8;
			var fiber = fiber + stickers * 1.5;
			var fat = fat + stickers * 11.3;
			var sodium = sodium + stickers * 314;
			var carbs = carbs + stickers * 26.2;
			var sugar = sugar + stickers * 1.5;
			
			var tempura = squiffy.get("tempura");
			var vitaminA = vitaminA + tempura * 2;
			var vitaminB = vitaminB + tempura * 0.21;
			var vitaminC = vitaminC + tempura * 0.0;
			var vitaminE = vitaminE + tempura * 1.11;
			var calcium = calcium + tempura * 11;
			var iron = iron + tempura * 0.5;
			var potassium = potassium + tempura * 62;
			var protein = protein + tempura * 8.1;
			var fiber = fiber + tempura * 0.1;
			var fat = fat + tempura * 3.1;
			var sodium = sodium + tempura * 445;
			var carbs = carbs + tempura * 13.7;
			var sugar = sugar + tempura * 3.4;
			
			var broccoli = squiffy.get("broccoli");
			var vitaminA = vitaminA + broccoli * 58;
			var vitaminB = vitaminB + broccoli * 0.00;
			var vitaminC = vitaminC + broccoli * 62.6; 
			var vitaminE = vitaminE + broccoli * 2.3;
			var calcium = calcium + broccoli * 62.4;
			var iron = iron + broccoli * 1.2;
			var potassium = potassium + broccoli * 457;
			var protein = protein + broccoli * 3.7;
			var fiber = fiber + broccoli * 5.1;
			var fat = fat + broccoli * 0.4;
			var sodium = sodium + broccoli * 13;
			var carbs = carbs + broccoli * 6.5;
			var sugar = sugar + broccoli * 1.8;
			
			var spinach = squiffy.get("spinach");
			var vitaminA = vitaminA + spinach * 10481;
			var vitaminB = vitaminB + spinach * 0.0;
			var vitaminC = vitaminC + spinach * 9.8;
			var vitaminE = vitaminE + spinach * 2.1;
			var calcium = calcium + spinach * 136;
			var iron = iron + spinach * 3.6;
			var potassium = potassium + spinach * 466;
			var protein = protein + spinach * 3.0;
			var fiber = fiber + spinach * 2.4;
			var fat = fat + spinach * 0.3;
			var sodium = sodium + spinach * 70.0;
			var carbs = carbs + spinach * 3.7;
			var sugar = sugar + spinach * 0.4;
			
			var beans = squiffy.get("beans");
			var vitaminA = vitaminA + beans * 18;
			var vitaminB = vitaminB + beans * 0;
			var vitaminC = vitaminC + beans * 4.5;
			var vitaminE = vitaminE + beans * 0.41;
			var calcium = calcium + beans * 55.1;
			var iron = iron + beans * 3.5;
			var potassium = potassium + beans * 637;
			var protein = protein + beans * 14;
			var fiber = fiber + beans * 15;
			var fat = fat + beans * 0.7;
			var sodium = sodium + beans * 0;
			var carbs = carbs + beans * 35;
			var sugar = sugar + beans * 0.1;
			
			var peanut = squiffy.get("peanut");
			var peanuts = squiffy.get("peanuts");
			     if (peanuts > 0){var peanut = peanut + peanuts * 1};
			var vitaminA = vitaminA + peanut * 0;
			var vitaminB = vitaminB + peanut * 0;
			var vitaminC = vitaminC + peanut * 0.0;
			var vitaminE = vitaminE + peanut * 3.20;
			var calcium = calcium + peanut * 23;
			var iron = iron + peanut * 0.8;
			var potassium = potassium + peanut * 204;
			var protein = protein + peanut * 8.5;
			var fiber = fiber + peanut * 2.7;
			var fat = fat + peanut * 11.4;
			var sodium = sodium + peanut * 96;
			var carbs = carbs + peanut * 8.4;
			var sugar = sugar + peanut * 1.1;
			
			var chia = squiffy.get("chia");
			var vocab = vocab + ", " + "chia";
			var vitaminA = vitaminA + chia * 0;
			var vitaminB = vitaminB + chia * 0.00;
			var vitaminC = vitaminC + chia * 0.0;
			var vitaminE = vitaminE + chia * 3.58;
			var calcium = calcium + chia * 224;
			var iron = iron + chia * 1.8;
			var potassium = potassium + chia * 238;
			var protein = protein + chia * 5.9;
			var fiber = fiber + chia * 8.0;
			var fat = fat + chia * 8.6;
			var sodium = sodium + chia * 0;
			var carbs = carbs + chia * 9.4;
			var sugar = sugar + chia * 0.1;
			
			 var sesame = squiffy.get("sesame");
			var vocab = vocab + ", " + "sesame";
			var vitaminA = vitaminA + sesame * 0;
			var vitaminB = vitaminB + sesame * 0;
			var vitaminC = vitaminC + sesame * 0.0;
			var vitaminE = vitaminE + sesame * 3.69;
			var calcium = calcium + sesame * 217;
			var iron = iron + sesame * 1.3;
			var potassium = potassium + sesame * 71;
			var protein = protein + sesame * 4;
			var fiber = fiber + sesame * 2;
			var fat = fat + sesame * 8.3;
			var sodium = sodium + sesame * 0;
			var carbs = carbs + sesame * 3.1;
			var sugar = sugar + sesame * 0.0;
			
			var walnut = squiffy.get("walnut");
			var walnuts = squiffy.get("walnuts");
			     if (walnuts > 0){var walnut = walnut + walnuts * 1};
			var vitaminA = vitaminA + walnut * 45;
			var vitaminB = vitaminB + walnut * 0;
			var vitaminC = vitaminC + walnut * 0.6;
			var vitaminE = vitaminE + walnut * 16.38;
			var calcium = calcium + walnut * 91;
			var iron = iron + walnut * 2.9;
			var potassium = potassium + walnut * 488;
			var protein = protein + walnut * 13.7;
			var fiber = fiber + walnut * 5.9;
			var fat = fat + walnut * 64.0;
			var sodium = sodium + walnut * 27;
			var carbs = carbs + walnut * 14.0;
			var sugar = sugar + walnut * 3.5;
			
			var butter = squiffy.get("butter");
			var vitaminA = vitaminA + butter * 312;
			var vitaminB = vitaminB + butter * 0.01;
			var vitaminC = vitaminC + butter * 0.0;
			var vitaminE = vitaminE + butter * 0.34;
			var calcium = calcium + butter * 3;
			var iron = iron + butter * 0.0;
			var potassium = potassium + butter * 2;
			var protein = protein + butter * 0.1;
			var fiber = fiber + butter * 0;
			    if (peanut < 1){
			var fat = fat + butter * 10.9;
			var sodium = sodium + butter * 87;
			var carbs = carbs + butter * 0.5;
			var sugar = sugar + butter * 0.0;
			}
			
			var barbecue = squiffy.get("barbecue");
			var vocab = vocab + ", " + "barbecue";
			var vitaminA = vitaminA + barbecue * 6;
			var vitaminB = vitaminB + barbecue * 0;
			var vitaminC = vitaminC + barbecue * 0;
			var vitaminE = vitaminE + barbecue * 4.45;
			var calcium = calcium + barbecue * 6;
			var iron = iron + barbecue * 0.6;
			var potassium = potassium + barbecue * 75;
			var protein = protein + barbecue * 1.5;
			var fiber = fiber + barbecue * 0.2;
			var fat = fat + barbecue * 0.2;
			var sodium = sodium + barbecue * 729;
			var carbs = carbs + barbecue * 9.0;
			var sugar = sugar + barbecue * 9.0;
			
			var buffalo = squiffy.get("buffalo");
			var vocab = vocab + ", " + "buffalo";
			var vitaminA = vitaminA + buffalo * 0;
			var vitaminB = vitaminB + buffalo * 0;
			var vitaminC = vitaminC + buffalo * 0;
			var vitaminE = vitaminE + buffalo * 0;
			var calcium = calcium + buffalo * 2.3;
			var iron = iron + buffalo * 0.1;
			var potassium = potassium + buffalo * 40.6;
			var protein = protein + buffalo * 0.1;
			var fiber = fiber + buffalo * 0;
			var fat = fat + buffalo * 0.2;
			var sodium = sodium + buffalo * 530;
			var carbs = carbs + buffalo * 0.5;
			var sugar = sugar + buffalo * 0.4;
			
			var soysauce = squiffy.get("soysauce");
			var vocab = vocab + ", " + "soy sauce";
			var vitaminA = vitaminA + soysauce * 0;
			var vitaminB = vitaminB + soysauce * 0;
			var vitaminC = vitaminC + soysauce * 0.0;
			var vitaminE = vitaminE + soysauce * 0.00;
			var calcium = calcium + soysauce * 2;
			var iron = iron + soysauce * 0.3;
			var potassium = potassium + soysauce * 59;
			var protein = protein + soysauce * 1.2;
			var fiber = fiber + soysauce * 0.1;
			var fat = fat + soysauce * 0.0;
			var sodium = sodium + soysauce * 612;
			var carbs = carbs + soysauce * 3.1;
			var sugar = sugar + soysauce * 1.7;
			
			var cocoa = squiffy.get("cocoa");
			var vocab = vocab + ", " + "cocoa";
			var vitaminA = vitaminA + cocoa * 2.2;
			var vitaminB = vitaminB + cocoa * 0.;
			var vitaminC = vitaminC + cocoa * 0.0;
			var vitaminE = vitaminE + cocoa * 0.0;
			var calcium = calcium + cocoa * 86.4;
			var iron = iron + cocoa * 0.7;
			var potassium = potassium + cocoa * 405;
			var protein = protein + cocoa * 2.3;
			var fiber = fiber + cocoa * 1.1;
			var fat = fat + cocoa * 0.5;
			var sodium = sodium + cocoa * 131;
			var carbs = carbs + cocoa * 10.8;
			var sugar = sugar + cocoa * 5.6;
			
			var lettuce = squiffy.get("lettuce");
			var vitaminA = vitaminA + lettuce * 90;
			var vitaminB = vitaminB + lettuce * 0;
			var vitaminC = vitaminC + lettuce * 2.4; 
			var vitaminE = vitaminE + lettuce * 0.15;
			var calcium = calcium + lettuce * 15;
			var iron = iron + lettuce * 0.3;
			var potassium = potassium + lettuce * 123;
			var protein = protein + lettuce * 0.6;
			var fiber = fiber + lettuce * 0.8;
			var fat = fat + lettuce * 0.1;
			var sodium = sodium + lettuce * 6;
			var carbs = carbs + lettuce * 2.4;
			var sugar = sugar + lettuce * 1.3;
			
			var cabbage = squiffy.get("cabbage");
			var vitaminA = vitaminA + cabbage * 48;
			var vitaminB = vitaminB + cabbage * 0.00;
			var vitaminC = vitaminC + cabbage * 68.4; 
			var vitaminE = vitaminE + cabbage * 0.18;
			var calcium = calcium + cabbage * 94;
			var iron = iron + cabbage * 0.8;
			var potassium = potassium + cabbage * 352;
			var protein = protein + cabbage * 1.6;
			var fiber = fiber + cabbage * 2.2;
			var fat = fat + cabbage * 46;
			var sodium = sodium + cabbage * 298;
			var carbs = carbs + cabbage * 13;
			var sugar = sugar + cabbage * 6.8;
			
			var kimchi = squiffy.get("kimchi");
			var vocab = vocab + ", " + "kimchi";
			var vitaminA = vitaminA + kimchi * 997;
			var vitaminB = vitaminB + kimchi * 0.04;
			var vitaminC = vitaminC + kimchi * 5.1;
			var vitaminE = vitaminE + kimchi * 1.20;
			var calcium = calcium + kimchi * 63;
			var iron = iron + kimchi * 1.1;
			var potassium = potassium + kimchi * 244;
			var protein = protein + kimchi * 2.0;
			var fiber = fiber + kimchi * 2.8;
			var fat = fat + kimchi * 0.4;
			var sodium = sodium + kimchi * 487;
			var carbs = carbs + kimchi * 5.8;
			var sugar = sugar + kimchi * 0.7;
			
			var bok = squiffy.get("bok");
			var vitaminA = vitaminA + bok * 333;
			var vitaminB = vitaminB + bok * 0;
			var vitaminC = vitaminC + bok * 44.2; 
			var vitaminE = vitaminE + bok * 0.41;
			var calcium = calcium + bok * 158;
			var iron = iron + bok * 1.8;
			var potassium = potassium + bok * 630;
			var protein = protein + bok * 2.7;
			var fiber = fiber + bok * 1.7;
			var fat = fat + bok * 0.3;
			var sodium = sodium + bok * 57;
			var carbs = carbs + bok * 1.1;
			var sugar = sugar + bok * 0;
			
			var carrot = squiffy.get("carrot");
			    var carrots = squiffy.get("carrots");
			     if (carrots > 0){var carrot = carrot + carrots * 0.5};
			var vitaminA = vitaminA + carrot * 1318;
			var vitaminB = vitaminB + carrot * 0;
			var vitaminC = vitaminC + carrot * 2.6;
			var vitaminE = vitaminE + carrot * 0.30;
			var calcium = calcium + carrot * 15;
			var iron = iron + carrot * 0.3;
			var potassium = potassium + carrot * 134;
			var protein = protein + carrot * 0.5;
			var fiber = fiber + carrot * 1.4;
			var fat = fat + carrot * 0.1;
			var sodium = sodium + carrot * 34;
			var carbs = carbs + carrot * 4.3;
			var sugar = sugar + carrot * 2.6;

			var onion = squiffy.get("onion");
    			var vocab = vocab + ", " + "onion";
    			var onions = squiffy.get("onions");
         		if (onions > 0){var onion = onion + onions * 2};
    		var vitaminA = vitaminA + onion * 0;
    		var vitaminB = vitaminB + onion * 0;
    		var vitaminC = vitaminC + onion * 5.6;
    		var vitaminE = vitaminE + onion * 0.03;
    		var calcium = calcium + onion * 25;
    		var iron = iron + onion * 0.4;
    		var potassium = potassium + onion * 145;
    		var protein = protein + onion * 1.0;
    		var fiber = fiber + onion * 1.3;
   			var fat = fat + onion * 0.1;
    		var sodium = sodium + onion * 3;
    		var carbs = carbs + onion * 10.0;
		    var sugar = sugar + onion * 5.3;
			
			var daikon = squiffy.get("daikon");
			var vocab = vocab + ", " + "daikon";
			var vitaminA = vitaminA + daikon * 0;
			var vitaminB = vitaminB + daikon * 0;
			var vitaminC = vitaminC + daikon * 63.8;
			var vitaminE = vitaminE + daikon * 0.00;
			var calcium = calcium + daikon * 110;
			var iron = iron + daikon * 0.5;
			var potassium = potassium + daikon * 574;
			var protein = protein + daikon * 2.3;
			var fiber = fiber + daikon * 5.0;
			var fat = fat + daikon * 0.5;
			var sodium = sodium + daikon * 21;
			var carbs = carbs + daikon * 17.9;
			var sugar = sugar + daikon * 3.0;
			
			var pumpkin = squiffy.get("pumpkin");
			var vitaminA = vitaminA + pumpkin * 4907;
			var vitaminB = vitaminB + pumpkin * 0;
			var vitaminC = vitaminC + pumpkin * 4.1;
			var vitaminE = vitaminE + pumpkin * 0.51;
			var calcium = calcium + pumpkin * 10;
			var iron = iron + pumpkin * 0.6;
			var potassium = potassium + pumpkin * 423;
			var protein = protein + pumpkin * 2.1;
			var fiber = fiber + pumpkin * 1.7;
			var fat = fat + pumpkin * 0.2;
			var sodium = sodium + pumpkin * 1;
			var carbs = carbs + pumpkin * 13.5;
			var sugar = sugar + pumpkin * 0;
			
			var squash = squiffy.get("squash");
			var vocab = vocab + ", " + "squash";
			var vitaminA = vitaminA + squash * 7;
			var vitaminB = vitaminB + squash * 0;
			var vitaminC = vitaminC + squash * 7.4;
			var vitaminE = vitaminE + squash * 0.05;
			var calcium = calcium + squash * 11;
			var iron = iron + squash * 0.2;
			var potassium = potassium + squash * 133;
			var protein = protein + squash * 1.3;
			var fiber = fiber + squash * 1.1;
			var fat = fat + squash * 0.1;
			var sodium = sodium + squash * 0;
			var carbs = carbs + squash * 4.4;
			var sugar = sugar + squash * 2.4;
			
			var seaweed = squiffy.get("seaweed");
			var vitaminA = vitaminA + seaweed * 500;
			var vitaminB = vitaminB + seaweed * 3.15;
			var vitaminC = vitaminC + seaweed * 0.0;
			var vitaminE = vitaminE + seaweed * 0.08;
			var calcium = calcium + seaweed * 15;
			var iron = iron + seaweed * 0.4;
			var potassium = potassium + seaweed * 40;
			var protein = protein + seaweed * 1.4;
			var fiber = fiber + seaweed * 0.8;
			var fat = fat + seaweed * 0.1;
			var sodium = sodium + seaweed * 43;
			var carbs = carbs + seaweed * 1.3;
			var sugar = sugar + seaweed * 0.0;
			
			var cucumber = squiffy.get("cucumber");
			var cucumbers = squiffy.get("cucumbers");
			     if (cucumbers > 0){var cucumber = cucumber + cucumbers * 1};
			var vitaminA = vitaminA + cucumber * 257;
			var vitaminB = vitaminB + cucumber * 0;
			var vitaminC = vitaminC + cucumber * 11.2;
			var vitaminE = vitaminE + cucumber * 0.13;
			var calcium = calcium + cucumber * 22;
			var iron = iron + cucumber * 0.2;
			var potassium = potassium + cucumber * 154;
			var protein = protein + cucumber * 0.9;
			var fiber = fiber + cucumber * 1.3;
			var fat = fat + cucumber * 0.2;
			var sodium = sodium + cucumber * 3;
			var carbs = carbs + cucumber * 2.4;
			var sugar = sugar + cucumber * 1.4;
			
			var bamboo = squiffy.get("bamboo");
			var vocab = vocab + ", " + "bamboo";
			var vitaminA = vitaminA + bamboo * 2;
			var vitaminB = vitaminB + bamboo * 0;
			var vitaminC = vitaminC + bamboo * 4.9;
			var vitaminE = vitaminE + bamboo * 0.38;
			var calcium = calcium + bamboo * 14.4;
			var iron = iron + bamboo * 0.3;
			var potassium = potassium + bamboo * 640;
			var protein = protein + bamboo * 2.2;
			var fiber = fiber + bamboo * 2.0;
			var fat = fat + bamboo * 0.2;
			var sodium = sodium + bamboo * 4.8;
			var carbs = carbs + bamboo * 2.3;
			var sugar = sugar + bamboo * 1.9;
			
			var eggplant = squiffy.get("eggplant");
			var vitaminA = vitaminA + eggplant * 0;
			var vitaminB = vitaminB + eggplant * 0;
			var vitaminC = vitaminC + eggplant * 1.4;
			var vitaminE = vitaminE + eggplant * 0.10;
			var calcium = calcium + eggplant * 10;
			var iron = iron + eggplant * 0.3;
			var potassium = potassium + eggplant * 195;
			var protein = protein + eggplant * 0.8;
			var fiber = fiber + eggplant * 1.4;
			var fat = fat + eggplant * 0.0;
			var sodium = sodium + eggplant * 2;
			var carbs = carbs + eggplant * 3.8;
			var sugar = sugar + eggplant * 0;
			
			var mushroom = squiffy.get("mushroom");
			var vocab = vocab + ", " + "mushroom";
			var mushrooms = squiffy.get("mushrooms");
			     if (mushrooms > 0){var mushroom = mushroom + mushrooms * 1};
			var vitaminA = vitaminA + mushroom * 0.0;
			var vitaminB = vitaminB + mushroom * 0.0;
			var vitaminC = vitaminC + mushroom * 0.0;
			var vitaminE = vitaminE + mushroom * 0.0;
			var calcium = calcium + mushroom * 4.0;
			var iron = iron + mushroom * 0.3;
			var potassium = potassium + mushroom * 396;
			var protein = protein + mushroom * 3.6;
			var fiber = fiber + mushroom * 1.8;
			var fat = fat + mushroom * 0.3;
			var sodium = sodium + mushroom * 12.0;
			var carbs = carbs + mushroom * 4.0;
			var sugar = sugar + mushroom * 0.0;
			
			var tomato = squiffy.get("tomato");
			var tomatos = squiffy.get("tomatoes");
			    if (tomatos > 0){var tomato = tomato + tomatos * 2};
			var vitaminA = vitaminA + tomato * 846;
			var vitaminB = vitaminB + tomato * 0;
			var vitaminC = vitaminC + tomato * 7.0; 
			var vitaminE = vitaminE + tomato * 0.34;
			var calcium = calcium + tomato * 5;
			var iron = iron + tomato * 0.1;
			var potassium = potassium + tomato * 109;
			var protein = protein + tomato * 0.4;
			var fiber = fiber + tomato * 0.5;
			var fat = fat + tomato * 0.1;
			var sodium = sodium + tomato * 1;
			var carbs = carbs + tomato * 2.0;
			var sugar = sugar + tomato * 1.1;
			
			var kiwi = squiffy.get("kiwi");
			var vitaminA = vitaminA + kiwi * 94;
			var vitaminB = vitaminB + kiwi * 0;
			var vitaminC = vitaminC + kiwi * 62.0;
			var vitaminE = vitaminE + kiwi * 1.44;
			var calcium = calcium + kiwi * 24;
			var iron = iron + kiwi * 0.3;
			var potassium = potassium + kiwi * 247;
			var protein = protein + kiwi * 0.9;
			var fiber = fiber + kiwi * 2.3;
			var fat = fat + kiwi * 0.3;
			var sodium = sodium + kiwi * 3;
			var carbs = carbs + kiwi * 11.9;
			var sugar = sugar + kiwi * 7.9;
			
			var pineapple = squiffy.get("pineapple");
			var vitaminA = vitaminA + pineapple * 58;
			var vitaminB = vitaminB + pineapple * 0;
			var vitaminC = vitaminC + pineapple * 24.0;
			var vitaminE = vitaminE + pineapple * 0.08;
			var calcium = calcium + pineapple * 20;
			var iron = iron + pineapple * 0.6;
			var potassium = potassium + pineapple * 324;
			var protein = protein + pineapple * 1.4;
			var fiber = fiber + pineapple * 2.2;
			var fat = fat + pineapple * 0.2;
			var sodium = sodium + pineapple * 0;
			var carbs = carbs + pineapple * 27.2;
			var sugar = sugar + pineapple * 23.2;
			
			var banana = squiffy.get("banana");
			var bananas = squiffy.get("bananas");
			    if (bananas > 0){var banana = banana + bananas * 2};
			var vitaminA = vitaminA + banana * 4;
			var vitaminB = vitaminB + banana * 0;
			var vitaminC = vitaminC + banana * 13.4;
			var vitaminE = vitaminE + banana * 0.38;
			var calcium = calcium + banana * 6;
			var iron = iron + banana * 0.5;
			var potassium = potassium + banana * 460;
			var protein = protein + banana * 1.9;
			var fiber = fiber + banana * 2.0;
			var fat = fat + banana * 0.1;
			var sodium = sodium + banana * 0;
			var carbs = carbs + banana * 27.6;
			var sugar = sugar + banana * 22.5;
			
			var apple = squiffy.get("apple");
			var vocab = vocab + ", " + "apple";
			var apples = squiffy.get("apples");
			     if (apples > 0){var apple = apple + apples * 2};
			var vitaminA = vitaminA + apple * 1333;
			var vitaminB = vitaminB + apple * 0;
			var vitaminC = vitaminC + apple * 4.5;
			var vitaminE = vitaminE + apple * 0.10;
			var calcium = calcium + apple * 6;
			var iron = iron + apple * 0.1;
			var potassium = potassium + apple * 164;
			var protein = protein + apple * 0.4;
			var fiber = fiber + apple * 2.2;
			var fat = fat + apple * 0.3;
			var sodium = sodium + apple * 6;
			var carbs = carbs + apple * 18.9;
			var sugar = sugar + apple * 16.8;
			
			var jujube = squiffy.get("jujube");
			var vocab = vocab + ", " + "jujube";
			var jujubes = squiffy.get("jujubes");
			     if (jujubes > 0){var jujube = jujube + jujubes * 2};
			var vitaminA = vitaminA + jujube * 57;
			var vitaminB = vitaminB + jujube * 0;
			var vitaminC = vitaminC + jujube * 25.9;
			var vitaminE = vitaminE + jujube * 0.09;
			var calcium = calcium + jujube * 5;
			var iron = iron + jujube * 0.2;
			var potassium = potassium + jujube * 136;
			var protein = protein + jujube * 0.8;
			var fiber = fiber + jujube * 1.1;
			var fat = fat + jujube * 0.1;
			var sodium = sodium + jujube * 1;
			var carbs = carbs + jujube * 7.6;
			var sugar = sugar + jujube * 5.2;
			
			var starfruit = squiffy.get("starfruit");
			var vocab = vocab + ", " + "star fruit";
			var vitaminA = vitaminA + starfruit * 88;
			var vitaminB = vitaminB + starfruit * 0;
			var vitaminC = vitaminC + starfruit * 108.5;
			var vitaminE = vitaminE + starfruit * 0.71;
			var calcium = calcium + starfruit * 5;
			var iron = iron + starfruit * 0.5;
			var potassium = potassium + starfruit * 372;
			var protein = protein + starfruit * 1.2;
			var fiber = fiber + starfruit * 3.2;
			var fat = fat + starfruit * 0.2;
			var sodium = sodium + starfruit * 0;
			var carbs = carbs + starfruit * 20.1;
			var sugar = sugar + starfruit * 15.4;
			
			var strawberry = squiffy.get("strawberry");
			var vocab = vocab + ", " + "strawberry" + ", " + "strawberries";
			var strawberries = squiffy.get("strawberries");
			     if (strawberries > 0){var strawberry = strawberry + strawberries * 5};
			var vitaminA = vitaminA + strawberry * 8;
			var vitaminB = vitaminB + strawberry * 0;
			var vitaminC = vitaminC + strawberry * 20.8;
			var vitaminE = vitaminE + strawberry * 0.14;
			var calcium = calcium + strawberry * 5;
			var iron = iron + strawberry * 0.1;
			var potassium = potassium + strawberry * 60;
			var protein = protein + strawberry * 0.3;
			var fiber = fiber + strawberry * 0.5;
			var fat = fat + strawberry * 0.1;
			var sodium = sodium + strawberry * 2;
			var carbs = carbs + strawberry * 2.8;
			var sugar = sugar + strawberry * 1.8;
			
			var blueberries = squiffy.get("blueberries");
			var vocab = vocab + ", " + "blueberr(y/ies)"
			var blueberry = squiffy.get("blueberry");
			     if (blueberry > 0){var blueberries = blueberries + blueberry * 1};
			var vitaminA = vitaminA + blueberries * 79;
			var vitaminB = vitaminB + blueberries * 0;
			var vitaminC = vitaminC + blueberries * 14;
			var vitaminE = vitaminE + blueberries * 0.8;
			var calcium = calcium + blueberries * 10;
			var iron = iron + blueberries * 0.4;
			var potassium = potassium + blueberries * 114;
			var protein = protein + blueberries * 1;
			var fiber = fiber + blueberries * 4;
			var fat = fat + blueberries * 0.5;
			var sodium = sodium + blueberries * 0;
			var carbs = carbs + blueberries * 21;
			var sugar = sugar + blueberries * 13;
			
			var mulberries = squiffy.get("mulberries");
			var vocab = vocab + ", " + "mulberries" + ", " + "mulberry";
			var mulberry = squiffy.get("mulberry");
			     if (mulberry > 0){var mulberries = mulberries + mulberry * 1};
			var vitaminA = vitaminA + mulberries * 35.0;
			var vitaminB = vitaminB + mulberries * 0.0;
			var vitaminC = vitaminC + mulberries * 51.0;
			var vitaminE = vitaminE + mulberries * 1.2;
			var calcium = calcium + mulberries * 54.6;
			var iron = iron + mulberries * 2.6;
			var potassium = potassium + mulberries * 272;
			var protein = protein + mulberries * 2.0;
			var fiber = fiber + mulberries * 2.4;
			var fat = fat + mulberries * 0.5;
			var sodium = sodium + mulberries * 14.0;
			var carbs = carbs + mulberries * 13.7;
			var sugar = sugar + mulberries * 11.3;
			
			var papaya = squiffy.get("papaya");
			var vitaminA = vitaminA + papaya * 665;
			var vitaminB = vitaminB + papaya * 0;
			var vitaminC = vitaminC + papaya * 58; 
			var vitaminE = vitaminE + papaya * 0.45;
			var calcium = calcium + papaya * 35;
			var iron = iron + papaya * 0.5;
			var potassium = potassium + papaya * 279;
			var protein = protein + papaya * 0.9;
			var fiber = fiber + papaya * 2.1;
			var fat = fat + papaya * 0.1;
			var sodium = sodium + papaya * 5;
			var carbs = carbs + papaya * 15;
			var sugar = sugar + papaya * 9.3;
			
			var watermelon = squiffy.get("watermelon");
			var vitaminA = vitaminA + watermelon * 687;
			var vitaminB = vitaminB + watermelon * 0;
			var vitaminC = vitaminC + watermelon * 6.8; 
			var vitaminE = vitaminE + watermelon * 0.05;
			var calcium = calcium + watermelon * 7;
			var iron = iron + watermelon * 0.2;
			var potassium = potassium + watermelon * 121;
			var protein = protein + watermelon * 0.8;
			var fiber = fiber + watermelon * 0.3;
			var fat = fat + watermelon * 0.1;
			var sodium = sodium + watermelon * 1;
			var carbs = carbs + watermelon * 8.0;
			var sugar = sugar + watermelon * 7.5;
			
			var pomelo = squiffy.get("pomelo");
			var vitaminA = vitaminA + pomelo * 0;
			var vitaminB = vitaminB + pomelo * 0;
			var vitaminC = vitaminC + pomelo * 28.5; 
			var vitaminE = vitaminE + pomelo * 0.38;
			var calcium = calcium + pomelo * 15;
			var iron = iron + pomelo * 0.0;
			var potassium = potassium + pomelo * 141;
			var protein = protein + pomelo * 0.8;
			var fiber = fiber + pomelo * 1.2;
			var fat = fat + pomelo * 0.1;
			var sodium = sodium + pomelo * 1;
			var carbs = carbs + pomelo * 8.3;
			var sugar = sugar + pomelo * 6.1;
			
			var passion = squiffy.get("passion");
			var vitaminA = vitaminA + passion * 647;
			var vitaminB = vitaminB + passion * 0;
			var vitaminC = vitaminC + passion * 12.8;
			var vitaminE = vitaminE + passion * 0;
			var calcium = calcium + passion * 2;
			var iron = iron + passion * 0.3;
			var potassium = potassium + passion * 80;
			var protein = protein + passion * 0.9;
			var fiber = fiber + passion * 2.1;
			var fat = fat + passion * 0.8;
			var sodium = sodium + passion * 1;
			var carbs = carbs + passion * 4.5;
			var sugar = sugar + passion * 3.9;
			
			var peach = squiffy.get("peach");
			var vitaminA = vitaminA + peach * 118;
			var vitaminB = vitaminB + peach * 0;
			var vitaminC = vitaminC + peach * 5.9;
			var vitaminE = vitaminE + peach * 0.87;
			var calcium = calcium + peach * 5;
			var iron = iron + peach * 0.2;
			var potassium = potassium + peach * 185;
			var protein = protein + peach * 0.8;
			var fiber = fiber + peach * 1.5;
			var fat = fat + peach * 0.2;
			var sodium = sodium + peach * 2;
			var carbs = carbs + peach * 8.7;
			var sugar = sugar + peach * 5.8;
			
			var mango = squiffy.get("mango");
			var vitaminA = vitaminA + mango * 1865;
			var vitaminB = vitaminB + mango * 0;
			var vitaminC = vitaminC + mango * 22.7;
			var vitaminE = vitaminE + mango * 1.20;
			var calcium = calcium + mango * 8;
			var iron = iron + mango * 0.3;
			var potassium = potassium + mango * 119;
			var protein = protein + mango * 0.6;
			var fiber = fiber + mango * 1.2;
			var fat = fat + mango * 0.2;
			var sodium = sodium + mango * 5;
			var carbs = carbs + mango * 13.0;
			var sugar = sugar + mango * 9.8;
			
			var guava = squiffy.get("guava");
			var vitaminA = vitaminA + guava * 102;
			var vitaminB = vitaminB + guava * 0;
			var vitaminC = vitaminC + guava * 275.8; 
			var vitaminE = vitaminE + guava * 0.50;
			var calcium = calcium + guava * 16;
			var iron = iron + guava * 0.4;
			var potassium = potassium + guava * 292;
			var protein = protein + guava * 1.4;
			var fiber = fiber + guava * 6.6;
			var fat = fat + guava * 0.2;
			var sodium = sodium + guava * 4;
			var carbs = carbs + guava * 19.6;
			var sugar = sugar + guava * 12.4;
			
			var plum = squiffy.get("plum");
			var vitaminA = vitaminA + plum * 85;
			var vitaminB = vitaminB + plum * 0;
			var vitaminC = vitaminC + plum * 1.9;
			var vitaminE = vitaminE + plum * 0.58;
			var calcium = calcium + plum * 4;
			var iron = iron + plum * 0.2;
			var potassium = potassium + plum * 152;
			var protein = protein + plum * 0.7;
			var fiber = fiber + plum * 1.5;
			var fat = fat + plum * 0.4;
			var sodium = sodium + plum * 0;
			var carbs = carbs + plum * 11.7;
			var sugar = sugar + plum * 0;
			
			var lemon = squiffy.get("lemon");
			var vitaminA = vitaminA + lemon * 0;
			var vitaminB = vitaminB + lemon * 0;
			var vitaminC = vitaminC + lemon * 34.0; 
			var vitaminE = vitaminE + lemon * 0.55;
			var calcium = calcium + lemon * 26;
			var iron = iron + lemon * 0.2;
			var potassium = potassium + lemon * 150;
			var protein = protein + lemon * 0.7;
			var fiber = fiber + lemon * 1.2;
			var fat = fat + lemon * 0.5;
			var sodium = sodium + lemon * 4;
			var carbs = carbs + lemon * 7.3;
			var sugar = sugar + lemon * 0.9;
			
			var raisins = squiffy.get("raisins");
			var vocab = vocab + ", " + "raisins";
			var vitaminA = vitaminA + raisins * 0.0;
			var vitaminB = vitaminB + raisins * 0.0;
			var vitaminC = vitaminC + raisins * 0.6;
			var vitaminE = vitaminE + raisins * 0.0;
			var calcium = calcium + raisins * 14.0;
			var iron = iron + raisins * 0.5;
			var potassium = potassium + raisins * 210;
			var protein = protein + raisins * 0.9;
			var fiber = fiber + raisins * 1.0;
			var fat = fat + raisins * 0.1;
			var sodium = sodium + raisins * 3.1;
			var carbs = carbs + raisins * 22.2;
			var sugar = sugar + raisins * 16.6;
			
			 var pie = squiffy.get("pie");
			    var pies = squiffy.get("pies");
			        if (pies > 0){var pie = pie + pies * 2};
			        if (pie > 0){
			var vitaminA = vitaminA + pie * 0;
			var vitaminB = vitaminB + pie * 0;
			var vitaminC = vitaminC + pie * 0;
			var vitaminE = vitaminE + pie * 0;
			}
			var calcium = calcium + pie * 5;
			var iron = iron + pie * 1;
			var potassium = potassium + pie * 0;
			var protein = protein + pie * 2.5;
			var fiber = fiber + pie * 1;
			var fat = fat + pie * 14;
			var sodium = sodium + pie * 380;
			var carbs = carbs + pie * 35;
			var sugar = sugar + pie * 20;
			
			var applepie = squiffy.get("applepie");
			var vitaminA = vitaminA + applepie * 145;
			var vitaminB = vitaminB + applepie * 0;
			var vitaminC = vitaminC + applepie * 3.7;
			var vitaminE = vitaminE + applepie * 0;
			var calcium = calcium + applepie * 12.9;
			var iron = iron + applepie * 1.4;
			var potassium = potassium + applepie * 76.1;
			var protein = protein + applepie * 2.2;
			var fiber = fiber + applepie * 1.9;
			var fat = fat + applepie * 12.9;
			var sodium = sodium + applepie * 311;
			var carbs = carbs + applepie * 39.8;
			var sugar = sugar + applepie * 13;
			
			var bananapie = squiffy.get("bananapie");
			var vitaminA = vitaminA + bananapie * 341;
			var vitaminB = vitaminB + bananapie * 0.4;
			var vitaminC = vitaminC + bananapie * 2.3;
			var vitaminE = vitaminE + bananapie * 0.6;
			var calcium = calcium + bananapie * 108;
			var iron = iron + bananapie * 1.5;
			var potassium = potassium + bananapie * 238;
			var protein = protein + bananapie * 6.3;
			var fiber = fiber + bananapie * 1.0;
			var fat = fat + bananapie * 19.6;
			var sodium = sodium + bananapie * 346;
			var carbs = carbs + bananapie * 47.4;
			var sugar = sugar + bananapie * 17.4;
			
			var pumpkinpie = squiffy.get("pumpkinpie");
			var vitaminA = vitaminA + pumpkinpie * 4567;
			var vitaminB = vitaminB + pumpkinpie * 0.5;
			var vitaminC = vitaminC + pumpkinpie * 0.0;
			var vitaminE = vitaminE + pumpkinpie * 1.0;
			var calcium = calcium + pumpkinpie * 85.1;
			var iron = iron + pumpkinpie * 1.2;
			var potassium = potassium + pumpkinpie * 222;
			var protein = protein + pumpkinpie * 5.2;
			var fiber = fiber + pumpkinpie * 2.4;
			var fat = fat + pumpkinpie * 13.0;
			var sodium = sodium + pumpkinpie * 310;
			var carbs = carbs + pumpkinpie * 46.3;
			var sugar = sugar + pumpkinpie * 20;
			
			var chickenpie = squiffy.get("chickenpie");
			var vitaminA = vitaminA + chickenpie * 2464;
			var vitaminB = vitaminB + chickenpie * 0.7;
			var vitaminC = vitaminC + chickenpie * 0.7;
			var vitaminE = vitaminE + chickenpie * 0.4;
			var calcium = calcium + chickenpie * 67.9;
			var iron = iron + chickenpie * 2.6;
			var potassium = potassium + chickenpie * 290;
			var protein = protein + chickenpie * 14.2;
			var fiber = fiber + chickenpie * 2.8;
			var fat = fat + chickenpie * 25.3;
			var sodium = sodium + chickenpie * 889;
			var carbs = carbs + chickenpie * 53.9;
			var sugar = sugar + chickenpie * 0;
			
			var puff = squiffy.get("puff");
			var vitaminA = vitaminA + puff * 697;
			var vitaminB = vitaminB + puff * 0.06;
			var vitaminC = vitaminC + puff * 0; 
			var vitaminE = vitaminE + puff * 3.26;
			var calcium = calcium + puff * 167;
			var iron = iron + puff * 1.6;
			var potassium = potassium + puff * 332;
			var protein = protein + puff * 10.3;
			var fiber = fiber + puff * 2.1;
			var fat = fat + puff * 40.4;
			var sodium = sodium + puff * 146;
			var carbs = carbs + puff * 46.2;
			var sugar = sugar + puff * 21.6;
			
			var chowder = squiffy.get("chowder");
			var sticky = squiffy.get("sticky");
			    if (sticky > 0){var chowder = chowder + sticky * 1};
			var vitaminA = vitaminA + chowder * 1026;
			var vitaminB = vitaminB + chowder * 0.03;
			var vitaminC = vitaminC + chowder * 0.5;
			var vitaminE = vitaminE + chowder * 2.55;
			var calcium = calcium + chowder * 12;
			var iron = iron + chowder * 0.7;
			var potassium = potassium + chowder * 92;
			var protein = protein + chowder * 1.2;
			var fiber = fiber + chowder * 0.8;
			var fat = fat + chowder * 1.7;
			var sodium = sodium + chowder * 1168;
			var carbs = carbs + chowder * 20.9;
			var sugar = sugar + chowder * 7.0;
			
			var fries = squiffy.get("fries");
			var vitaminA = vitaminA + fries * 2;
			var vitaminB = vitaminB + fries * 0;
			var vitaminC = vitaminC + fries * 7; 
			var vitaminE = vitaminE + fries * 1.03;
			var calcium = calcium + fries * 10;
			var iron = iron + fries * 0.5;
			var potassium = potassium + fries * 414;
			var protein = protein + fries * 3;
			var fiber = fiber + fries * 3;
			var fat = fat + fries * 10;
			var sodium = sodium + fries * 160;
			var carbs = carbs + fries * 29;
			var sugar = sugar + fries * 0;
			
			var cheerios = squiffy.get("cheerios");
			var vitaminA = vitaminA + cheerios * 300;
			var vitaminB = vitaminB + cheerios * 2;
			var vitaminC = vitaminC + cheerios * 4.5;
			var vitaminE = vitaminE + cheerios * 0;
			var calcium = calcium + cheerios * 130;
			var iron = iron + cheerios * 12.6;
			var potassium = potassium + cheerios * 250;
			var protein = protein + cheerios * 5;
			var fiber = fiber + cheerios * 4;
			var fat = fat + cheerios * 2.5;
			var sodium = sodium + cheerios * 190;
			var carbs = carbs + cheerios * 29;
			var sugar = sugar + cheerios * 2;
			
			var granola = squiffy.get("granola");
			var vocab = vocab + ", " + "granola";
			var vitaminA = vitaminA + granola * 3.4;
			var vitaminB = vitaminB + granola * 0.1;
			var vitaminC = vitaminC + granola * 0.1;
			var vitaminE = vitaminE + granola * 0.8;
			var calcium = calcium + granola * 56.2;
			var iron = iron + granola * 1.3;
			var potassium = potassium + granola * 222;
			var protein = protein + granola * 5.0;
			var fiber = fiber + granola * 3.3;
			var fat = fat + granola * 6.2;
			var sodium = sodium + granola * 24.0;
			var carbs = carbs + granola * 34.9;
			var sugar = sugar + granola * 12.4;
			
			var rice = squiffy.get("rice");
			var vitaminA = vitaminA + rice * 0;
			var vitaminB = vitaminB + rice * 0;
			var vitaminC = vitaminC + rice * 1.8;
			var vitaminE = vitaminE + rice * 0.08;
			var calcium = calcium + rice * 2;
			var iron = iron + rice * 0.2;
			var potassium = potassium + rice * 80;
			var protein = protein + rice * 6.2;
			var fiber = fiber + rice * 1.2;
			var fat = fat + rice * 0.6;
			var sodium = sodium + rice * 4;
			var carbs = carbs + rice * 82.0;
			var sugar = sugar + rice * 0;
			
			var potato = squiffy.get("potato");
			var potatoes = squiffy.get("potatoes");
			     if (potatoes > 0){var potato = potato + potatoes * 0.75};
			var vitaminA = vitaminA + potato * 0;
			var vitaminB = vitaminB + potato * 0;
			var vitaminC = vitaminC + potato * 29.5;
			var vitaminE = vitaminE + potato * 0.02;
			var calcium = calcium + potato * 4;
			var iron = iron + potato * 0.6;
			var potassium = potassium + potato * 386;
			var protein = protein + potato * 2.6;
			var fiber = fiber + potato * 1.3;
			var fat = fat + potato * 0.2;
			var sodium = sodium + potato * 3;
			var carbs = carbs + potato * 15.8;
			var sugar = sugar + potato * 0;
			
			 var taro = squiffy.get("taro");
			var vocab = vocab + ", " + "taro";
			var vitaminA = vitaminA + taro * 84.0;
			var vitaminB = vitaminB + taro * 0.0;
			var vitaminC = vitaminC + taro * 5.0;
			var vitaminE = vitaminE + taro * 2.9;
			var calcium = calcium + taro * 18.0;
			var iron = iron + taro * 0.7;
			var potassium = potassium + taro * 484;
			var protein = protein + taro * 0.5;
			var fiber = fiber + taro * 5.1;
			var fat = fat + taro * 0.1;
			var sodium = sodium + taro * 15.0;
			var carbs = carbs + taro * 34.6;
			var sugar = sugar + taro * 0.5;
			
			var taroball = squiffy.get("taroball");
			var vocab = vocab + ", " + "taroball";
			var vitaminA = vitaminA + taroball * 5;
			var vitaminB = vitaminB + taroball * 0.00;
			var vitaminC = vitaminC + taroball * 0.0;
			var vitaminE = vitaminE + taroball * 0.32;
			var calcium = calcium + taroball * 29;
			var iron = iron + taroball * 3.0;
			var potassium = potassium + taroball * 183;
			var protein = protein + taroball * 0.9;
			var fiber = fiber + taroball * 0.8;
			var fat = fat + taroball * 0.2;
			var sodium = sodium + taroball * 2;
			var carbs = carbs + taroball * 52.1;
			var sugar = sugar + taroball * 2.8;
			var corn = squiffy.get("corn");
			var vitaminA = vitaminA + corn * 225;
			var vitaminB = vitaminB + corn * 0;
			var vitaminC = vitaminC + corn * 6.8; 
			var vitaminE = vitaminE + corn * 0.94;
			var calcium = calcium + corn * 4;
			var iron = iron + corn * 0.6;
			var potassium = potassium + corn * 336;
			var protein = protein + corn * 4.1;
			var fiber = fiber + corn * 5.9;
			var fat = fat + corn * 3.1;
			var sodium = sodium + corn * 3;
			var carbs = carbs + corn * 22.3;
			var sugar = sugar + corn * 8.8;
			
			var pizza = squiffy.get("pizza");
			var vitaminA = vitaminA + pizza * 1937;
			var vitaminB = vitaminB + pizza * 0.75;
			var vitaminC = vitaminC + pizza * 0;
			var vitaminE = vitaminE + pizza * 4.99;
			var calcium = calcium + pizza * 92;
			var iron = iron + pizza * 1.4;
			var potassium = potassium + pizza * 689;
			var protein = protein + pizza * 26.7;
			var fiber = fiber + pizza * 5.7;
			var fat = fat + pizza * 19.5;
			var sodium = sodium + pizza * 1162;
			var carbs = carbs + pizza * 79.5;
			var sugar = sugar + pizza * 0;
			
			var bread = squiffy.get("bread");
			var sandwich = squiffy.get("sandwich");
			    if (sandwich > 0){var bread = bread + sandwich * 2};
			var bun = squiffy.get("bun");
			    if (bun > 0){var bread = bread + bun * 2};
			var toast = squiffy.get("toast");
			    if (toast > 0){var bread = bread + toast * 1};
			var vitaminA = vitaminA + bread * 0;
			var vitaminB = vitaminB + bread * 0;
			var vitaminC = vitaminC + bread * 0.0;
			var vitaminE = vitaminE + bread * 0.30;
			var calcium = calcium + bread * 8;
			var iron = iron + bread * 0.7;
			var potassium = potassium + bread * 49;
			var protein = protein + bread * 5.5;
			var fiber = fiber + bread * 0.9;
			var fat = fat + bread * 0.6;
			var sodium = sodium + bread * 97;
			var carbs = carbs + bread * 28.3;
			var sugar = sugar + bread * 1.2;
			
			var bagel = squiffy.get("bagel");
			var vocab = vocab + ", " + "bagel";
			var bagels = squiffy.get("bagels");
			     if (bagels > 0){var bagel = bagel + bagels * 2};
			var vitaminA = vitaminA + bagel * 114;
			var vitaminB = vitaminB + bagel * 0.;
			var vitaminC = vitaminC + bagel * 0.6;
			var vitaminE = vitaminE + bagel * 0;
			var calcium = calcium + bagel * 13.7;
			var iron = iron + bagel * 4.2;
			var potassium = potassium + bagel * 71.4;
			var protein = protein + bagel * 11.1;
			var fiber = fiber + bagel * 2.4;
			var fat = fat + bagel * 2.2;
			var sodium = sodium + bagel * 530;
			var carbs = carbs + bagel * 55.6;
			var sugar = sugar + bagel * 0;
			
			var cake = squiffy.get("cake");
			var cupcake = squiffy.get("cupcake");
			var cupcakes = squiffy.get("cupcake");
			if (cupcake > 0){var cake = cake + cupcake};
			if (cupcakes > 0){var cake = cake + cupcakes * 2};
			var vitaminA = vitaminA + cake * 60;
			var vitaminB = vitaminB + cake * 0.08;
			var vitaminC = vitaminC + cake * 0;
			var vitaminE = vitaminE + cake * 1.62;
			var calcium = calcium + cake * 10;
			var iron = iron + cake * 0.4;
			var potassium = potassium + cake * 39;
			var protein = protein + cake * 2.3;
			var fiber = fiber + cake * 0.2;
			var fat = fat + cake * 5.2;
			var sodium = sodium + cake * 27;
			var carbs = carbs + cake * 17.1;
			var sugar = sugar + cake * 10.4;
			
			
			var cookie = squiffy.get("cookie");
			var vocab = vocab + ", " + "cookie";
			var cookies = squiffy.get("cookies");
			     if (cookies > 0){var cookie = cookie + cookies * 2};
			var vitaminA = vitaminA + cookie * 4.6;
			var vitaminB = vitaminB + cookie * 0;
			var vitaminC = vitaminC + cookie * 0.0;
			var vitaminE = vitaminE + cookie * 0;
			var calcium = calcium + cookie * 6.0;
			var iron = iron + cookie * 0.6;
			var potassium = potassium + cookie * 21.1;
			var protein = protein + cookie * 1.2;
			var fiber = fiber + cookie * 0.4;
			var fat = fat + cookie * 3.1;
			var sodium = sodium + cookie * 154;
			var carbs = carbs + cookie * 16.6;
			var sugar = sugar + cookie * 4;
			
			var donut = squiffy.get("donut");
			var vocab = vocab + ", " + "donut";
			var donuts = squiffy.get("donuts");
			     if (donuts > 0){var donut = donut + donuts * 2};
			var vitaminA = vitaminA + donut * 107;
			var vitaminB = vitaminB + donut * 0.10;
			var vitaminC = vitaminC + donut * 0.0;
			var vitaminE = vitaminE + donut * 6.07;
			var calcium = calcium + donut * 41;
			var iron = iron + donut * 0.8;
			var potassium = potassium + donut * 106;
			var protein = protein + donut * 5.3;
			var fiber = fiber + donut * 2.0;
			var fat = fat + donut * 19.8;
			var sodium = sodium + donut * 265;
			var carbs = carbs + donut * 50.3;
			var sugar = sugar + donut * 13.4;
			
			var blacksugar = squiffy.get("blacksugar");
			var vocab = vocab + ", " + "black sugar";
			var vitaminA = vitaminA + blacksugar * 0;
			var vitaminB = vitaminB + blacksugar * 0;
			var vitaminC = vitaminC + blacksugar * 0;
			var vitaminE = vitaminE + blacksugar * 0.30;
			var calcium = calcium + blacksugar * 32;
			var iron = iron + blacksugar * 0;
			var potassium = potassium + blacksugar * 32;
			var protein = protein + blacksugar * 0.0;
			var fiber = fiber + blacksugar * 0.0;
			var fat = fat + blacksugar * 0.0;
			var sodium = sodium + blacksugar * 4;
			var carbs = carbs + blacksugar * 6.6;
			var sugar = sugar + blacksugar * 6.6;
			
			var sugars = squiffy.get("sugars");
			var vocab = vocab + ", " + "sugar";
			var vitaminA = vitaminA + sugars * 0.0;
			var vitaminB = vitaminB + sugars * 0.0;
			var vitaminC = vitaminC + sugars * 0.0;
			var vitaminE = vitaminE + sugars * 0.0;
			var calcium = calcium + sugars * 0.0;
			var iron = iron + sugars * 0.0;
			var potassium = potassium + sugars * 0.1;
			var protein = protein + sugars * 0.0;
			var fiber = fiber + sugars * 0.0;
			var fat = fat + sugars * 0.0;
			var sodium = sodium + sugars * 0.0;
			var carbs = carbs + sugars * 4.0;
			var sugar = sugar + sugars * 4.0;
			
			var oatmeal = squiffy.get("oatmeal");
			var vitaminA = vitaminA + oatmeal * 0;
			var vitaminB = vitaminB + oatmeal * 0;
			var vitaminC = vitaminC + oatmeal * 0.4; 
			var vitaminE = vitaminE + oatmeal * 0.59;
			var calcium = calcium + oatmeal * 25;
			var iron = iron + oatmeal * 3.7;
			var potassium = potassium + oatmeal * 279;
			var protein = protein + oatmeal * 10.0;
			var fiber = fiber + oatmeal * 8.8;
			var fat = fat + oatmeal * 8.1;
			var sodium = sodium + oatmeal * 3;
			var carbs = carbs + oatmeal * 57.0;
			var sugar = sugar + oatmeal * 0.8;
			
			var pancake = squiffy.get("pancake");
			var pancakes = squiffy.get("pancakes");
			     if (pancakes > 0){var pancake = pancake + pancakes * 2};
			var vitaminA = vitaminA + pancake * 27;
			var vitaminB = vitaminB + pancake * 0.06;
			var vitaminC = vitaminC + pancake * 0.0;
			var vitaminE = vitaminE + pancake * 0.24;
			var calcium = calcium + pancake * 40;
			var iron = iron + pancake * 0.2;
			var potassium = potassium + pancake * 54;
			var protein = protein + pancake * 1.2;
			var fiber = fiber + pancake * 0.5;
			var fat = fat + pancake * 1.0;
			var sodium = sodium + pancake * 87;
			var carbs = carbs + pancake * 20.9;
			var sugar = sugar + pancake * 7.6;
			
			var luobogao = squiffy.get("luobogao");
			var luobogaos = squiffy.get("luobogaos");
			    if (luobogaos > 0){var luobogao = luobogao + luobogaos * 1};
			var vitaminA = vitaminA + luobogao * 10;
			var vitaminB = vitaminB + luobogao * 0.11;
			var vitaminC = vitaminC + luobogao * 1.7;
			var vitaminE = vitaminE + luobogao * 0.35;
			var calcium = calcium + luobogao * 8;
			var iron = iron + luobogao * 0.6;
			var potassium = potassium + luobogao * 43;
			var protein = protein + luobogao * 3.1;
			var fiber = fiber + luobogao * 1.3;
			var fat = fat + luobogao * 3.2;
			var sodium = sodium + luobogao * 351;
			var carbs = carbs + luobogao * 28.6;
			var sugar = sugar + luobogao * 0.0;
			
			var instant = squiffy.get("instant");
			var vitaminA = vitaminA + instant * 117;
			var vitaminB = vitaminB + instant * 0.07;
			var vitaminC = vitaminC + instant * 0;
			var vitaminE = vitaminE + instant * 2.44;
			var calcium = calcium + instant * 5;
			var iron = iron + instant * 0.6;
			var potassium = potassium + instant * 74;
			var protein = protein + instant * 3.8;
			var fiber = fiber + instant * 0.7;
			var fat = fat + instant * 9.8;
			var sodium = sodium + instant * 831;
			var carbs = carbs + instant * -20;
			var sugar = sugar + instant * 0.6;
			
			var noodles = squiffy.get("noodles");
			var vitaminA = vitaminA + noodles * 0;
			var vitaminB = vitaminB + noodles * 0;
			var vitaminC = vitaminC + noodles * 0.0;
			var vitaminE = vitaminE + noodles * 0.22;
			var calcium = calcium + noodles * 8;
			var iron = iron + noodles * 1;
			var potassium = potassium + noodles * 62;
			var protein = protein + noodles * 8;
			var fiber = fiber + noodles * 2;
			var fat = fat + noodles * 1;
			var sodium = sodium + noodles * 1.4;
			var carbs = carbs + noodles * 49.7;
			var sugar = sugar + noodles * 0.8;
			
			var cheese = squiffy.get("cheese");
			var vitaminA = vitaminA + cheese * 236;
			var vitaminB = vitaminB + cheese * 0.09;
			var vitaminC = vitaminC + cheese * 0.1; 
			var vitaminE = vitaminE + cheese * 0.2;
			var calcium = calcium + cheese * 133;
			var iron = iron + cheese * 0.2;
			var potassium = potassium + cheese * 15;
			var protein = protein + cheese * 4;
			var fiber = fiber + cheese * 0;
			var fat = fat + cheese * 5.2;
			var sodium = sodium + cheese * 351;
			var carbs = carbs + cheese * 1.3;
			var sugar = sugar + cheese * 0.4;
			
			var milk = squiffy.get("milk");
			var vitaminA = vitaminA + milk * 343;
			var vitaminB = vitaminB + milk * 1.51;
			var vitaminC = vitaminC + milk * 1.0;
			var vitaminE = vitaminE + milk * 0.19;
			var calcium = calcium + milk * 276;
			var iron = iron + milk * 0.2;
			var potassium = potassium + milk * 353;
			var protein = protein + milk * 7.9;
			var fiber = fiber + milk * 0.0;
			var fat = fat + milk * 8.6;
			var sodium = sodium + milk * 89;
			var carbs = carbs + milk * 11.5;
			var sugar = sugar + milk * 10.6;
			
			var boba = squiffy.get("boba");
			var boba = boba * 0.6;
			var vocab = vocab + ", " + "boba";
			var vitaminA = vitaminA + boba * 0.0;
			var vitaminB = vitaminB + boba * 0.0;
			var vitaminC = vitaminC + boba * 0.0;
			var vitaminE = vitaminE + boba * 0.0;
			var calcium = calcium + boba * 20.0;
			var iron = iron + boba * 1.6;
			var potassium = potassium + boba * 11.0;
			var protein = protein + boba * 0.2;
			var fiber = fiber + boba * 0.9;
			var fat = fat + boba * 0.0;
			var sodium = sodium + boba * 1.0;
			var carbs = carbs + boba * 88.7;
			var sugar = sugar + boba * 3.3;
			
			var soymilk = squiffy.get("soymilk");
			var vocab = vocab + ", " + "soy";
			var vitaminA = vitaminA + soymilk * 0;
			var vitaminB = vitaminB + soymilk * 0;
			var vitaminC = vitaminC + soymilk * 2.5;
			var vitaminE = vitaminE + soymilk * 1.88;
			var calcium = calcium + soymilk * 30;
			var iron = iron + soymilk * 1.0;
			var potassium = potassium + soymilk * 226;
			var protein = protein + soymilk * 8.1;
			var fiber = fiber + soymilk * 5.3;
			var fat = fat + soymilk * 3.3;
			var sodium = sodium + soymilk * 91;
			var carbs = carbs + soymilk * 22.9;
			var sugar = sugar + soymilk * 13.0;
			
			var yogurt = squiffy.get("yogurt");
			var vocab = vocab + ", " + "yogurt";
			var yoghurt = squiffy.get("yoghurt");
			     if (yoghurt > 0){var yogurt = yogurt + yoghurt * 1};
			var vitaminA = vitaminA + yogurt * 68;
			var vitaminB = vitaminB + yogurt * 0.15;
			var vitaminC = vitaminC + yogurt * 0.0;
			var vitaminE = vitaminE + yogurt * 0.05;
			var calcium = calcium + yogurt * 55;
			var iron = iron + yogurt * 0.1;
			var potassium = potassium + yogurt * 93;
			var protein = protein + yogurt * 2.4;
			var fiber = fiber + yogurt * 0;
			var fat = fat + yogurt * 1.8;
			var sodium = sodium + yogurt * 38;
			var carbs = carbs + yogurt * 10.4;
			var sugar = sugar + yogurt * 9.2;
			
			var tofu = squiffy.get("tofu");
			var vitaminA = vitaminA + tofu * 0;
			var vitaminB = vitaminB + tofu * 0;
			var vitaminC = vitaminC + tofu * 0.0; 
			var vitaminE = vitaminE + tofu * 2.77;
			var calcium = calcium + tofu * 140;
			var iron = iron + tofu * 2.0;
			var potassium = potassium + tofu * 180;
			var protein = protein + tofu * 8.5;
			var fiber = fiber + tofu * 0.6;
			var fat = fat + tofu * 3.4;
			var sodium = sodium + tofu * 2;
			var carbs = carbs + tofu * 6.0;
			var sugar = sugar + tofu * 0;
			
			var fried = squiffy.get("fried");
			var fat = fat + fried * 13;
			var carbs = carbs + fried * 2;
			var sodium = sodium + fried * 400;
			var honey = squiffy.get("honey");
			var vitaminA = vitaminA + honey * 0;
			var vitaminB = vitaminB + honey * 0.00;
			var vitaminC = vitaminC + honey * 0.7; 
			var vitaminE = vitaminE + honey * 0.01;
			var calcium = calcium + honey * 0;
			var iron = iron + honey * 0;
			var potassium = potassium + honey * 0;
			var protein = protein + honey * 0.1;
			var fiber = fiber + honey * 0;
			var fat = fat + honey * 0.1;
			var sodium = sodium + honey * 0;
			var carbs = carbs + honey * 19.9;
			var sugar = sugar + honey * 15.4;
			
			var curry = squiffy.get("curry");
			var vitaminA = vitaminA + curry * 12;
			var vitaminB = vitaminB + curry * 0.00;
			var vitaminC = vitaminC + curry * 0.0;
			var vitaminE = vitaminE + curry * 1.22;
			var calcium = calcium + curry * 15;
			var iron = iron + curry * 0.3;
			var potassium = potassium + curry * 49;
			var protein = protein + curry * 1.0;
			var fiber = fiber + curry * 0.9;
			var fat = fat + curry * 7.2;
			var sodium = sodium + curry * 752;
			var carbs = carbs + curry * 8.2;
			var sugar = sugar + curry * 1.8;
			
			var ketchup = squiffy.get("ketchup");
			var vitaminA = vitaminA + ketchup * 88;
			var vitaminB = vitaminB + ketchup * 0;
			var vitaminC = vitaminC + ketchup * 0;
			var vitaminE = vitaminE + ketchup * 2.58;
			var calcium = calcium + ketchup * 3;
			var iron = iron + ketchup * 0.2;
			var potassium = potassium + ketchup * 110;
			var protein = protein + ketchup * 0.4;
			var fiber = fiber + ketchup * 0.4;
			var fat = fat + ketchup * 0.0;
			var sodium = sodium + ketchup * 312;
			var carbs = carbs + ketchup * 7.5;
			var sugar = sugar + ketchup * 0;
			
			var mayonnaise = squiffy.get("mayonnaise");
			var vocab = vocab + ", " + "mayo(nnaise)";
			var vitaminA = vitaminA + mayonnaise * 18;
			var vitaminB = vitaminB + mayonnaise * 0.02;
			var vitaminC = vitaminC + mayonnaise * 0.0;
			var vitaminE = vitaminE + mayonnaise * 4.31;
			var calcium = calcium + mayonnaise * 1;
			var iron = iron + mayonnaise * 0.1;
			var potassium = potassium + mayonnaise * 15;
			var protein = protein + mayonnaise * 0.3;
			var fiber = fiber + mayonnaise * 0.0;
			var fat = fat + mayonnaise * 9.2;
			var sodium = sodium + mayonnaise * 137;
			var carbs = carbs + mayonnaise * 1.6;
			var sugar = sugar + mayonnaise * 0;
			
			var ranch = squiffy.get("ranch");
			var vocab = vocab + ", " + "ranch dressing";
			var vitaminA = vitaminA + ranch * 15;
			var vitaminB = vitaminB + ranch * 0;
			var vitaminC = vitaminC + ranch * 1.8;
			var vitaminE = vitaminE + ranch * 11.24;
			var calcium = calcium + ranch * 453;
			var iron = iron + ranch * 11.6;
			var potassium = potassium + ranch * 302;
			var protein = protein + ranch * 11.9;
			var fiber = fiber + ranch * 6.7;
			var fat = fat + ranch * 30.1;
			var sodium = sodium + ranch * 2;
			var carbs = carbs + ranch * 12.1;
			var sugar = sugar + ranch * 0;
			
			var sesamedressing = squiffy.get("sesamedressing");
			var vocab = vocab + ", " + "sesame dressing";
			var vitaminA = vitaminA + sesamedressing * 56;
			var vitaminB = vitaminB + sesamedressing * 0.01;
			var vitaminC = vitaminC + sesamedressing * 0.0;
			var vitaminE = vitaminE + sesamedressing * 10.37;
			var calcium = calcium + sesamedressing * 229;
			var iron = iron + sesamedressing * 1.6;
			var potassium = potassium + sesamedressing * 163;
			var protein = protein + sesamedressing * 7.5;
			var fiber = fiber + sesamedressing * 2.8;
			var fat = fat + sesamedressing * 36.5;
			var sodium = sodium + sesamedressing * 978;
			var carbs = carbs + sesamedressing * 6.7;
			var sugar = sugar + sesamedressing * 2.9;
			
			var tomatosauce = squiffy.get("tomatosauce");
			var vitaminA = vitaminA + tomatosauce * 1061;
			var vitaminB = vitaminB + tomatosauce * 0.0;
			var vitaminC = vitaminC + tomatosauce * 17.2;
			var vitaminE = vitaminE + tomatosauce * 3.5;
			var calcium = calcium + tomatosauce * 31.9;
			var iron = iron + tomatosauce * 2.5;
			var potassium = potassium + tomatosauce * 811;
			var protein = protein + tomatosauce * 3.2;
			var fiber = fiber + tomatosauce * 3.7;
			var fat = fat + tomatosauce * 0.4;
			var sodium = sodium + tomatosauce * 1284;
			var carbs = carbs + tomatosauce * 14.1;
			var sugar = sugar + tomatosauce * 10.4;
			
			var spaghetti = squiffy.get("spaghetti");
			var vitaminA = vitaminA + spaghetti * 0.0;
			var vitaminB = vitaminB + spaghetti * 0.0;
			var vitaminC = vitaminC + spaghetti * 0.0;
			var vitaminE = vitaminE + spaghetti * 0.1;
			var calcium = calcium + spaghetti * 9.8;
			var iron = iron + spaghetti * 1.8;
			var potassium = potassium + spaghetti * 61.6;
			var protein = protein + spaghetti * 8.1;
			var fiber = fiber + spaghetti * 2.5;
			var fat = fat + spaghetti * 1.3;
			var sodium = sodium + spaghetti * 1.4;
			var carbs = carbs + spaghetti * 43.2;
			var sugar = sugar + spaghetti * 0.8;
			
			
			    var cheetos = squiffy.get("cheetos");
			    var cheetosbag = squiffy.get("cheetosbag");
			    var vocab = vocab + ", " + "cheetos";
			    if (cheetosbag > 0){var cheetos = cheetos + cheetosbag * 9};
			var vitaminA = vitaminA + cheetos * 0;
			var vitaminB = vitaminB + cheetos * 0;
			var vitaminC = vitaminC + cheetos * 0; 
			var vitaminE = vitaminE + cheetos * 1.31;
			var calcium = calcium + cheetos * 10;
			var iron = iron + cheetos * 2;
			var potassium = potassium + cheetos * 50;
			var protein = protein + cheetos * 2;
			var fiber = fiber + cheetos * 1;
			var fat = fat + cheetos * 10;
			var sodium = sodium + cheetos * 178;
			var carbs = carbs + cheetos * 15.7;
			var sugar = sugar + cheetos * 1;
			var cola = squiffy.get("cola");
			var Coke = squiffy.get("coke");
			var Pepsi = squiffy.get("pepsi");
			var vocab = vocab + ", " + "cola" + ", " + "coke" + ", " + "pepsi";
			     if (Coke > 0){var cola = Coke + cola * 1};
			     if (Pepsi > 0){var cola = Pepsi + cola * 1};
			var sodium = sodium + cola * 45;
			var sugar = sugar + cola * 39;
			
			var soda = squiffy.get("soda");
			var Sprite = squiffy.get("sprite");
			var vocab = vocab + ", " + "soda" + ", " + "sprite"
			     if (Sprite > 0){var soda = Sprite + soda * 1};
			var sodium = sodium + soda * 23;
			var sugar = sugar + soda * 26;
			
			if (lemonade > 0){
			    var fiber = fiber - 1.08;
			    }
			var juice = squiffy.get("juice");
			var fiber = fiber - juice * 2;
			var sugar = sugar + juice * 5;
			
			var brown = squiffy.get("brown");
			var wheat = squiffy.get("wheat");
			    if (wheat > 0){var brown = brown + wheat * 1}
			    if (sandwich > 0){var brown = brown + wheat * 2}
			var vitaminE = vitaminE + brown * 1.70;
			var calcium = calcium + brown * 6;
			var iron = iron + brown * 0.7;
			var potassium = potassium + brown * 75;
			var fiber = fiber + brown * 1.6;
			var fat = fat + brown * 1.2;
			var sodium = sodium + brown * -2;
			var carbs = carbs + brown * -5;
			
			
			var chips = squiffy.get("chips");
			   if (potato > 0){
			var vitaminE = vitaminE + chips * 16.57;
			var calcium = calcium + chips * 13;
			var iron = iron + chips * 1.1;
			var potassium = potassium + chips * 400;
			}
			var protein = protein + chips * 2.6;
			var fiber = fiber + chips * 0.9;
			var fat = fat + chips * 34.1;
			var sodium = sodium + chips * 380;
			var carbs = carbs + chips * 45.8;
			var sugar = sugar + chips * 1.9;
			
			
			set("vitaminA", vitaminA.toFixed(2).replace(/\.?0+$/, ""));
			set("vitaminB", vitaminB.toFixed(2).replace(/\.?0+$/, ""));
			set("vitaminC", vitaminC.toFixed(2).replace(/\.?0+$/, ""));
			set("vitaminE", vitaminE.toFixed(2).replace(/\.?0+$/, ""));;
			set("calcium", calcium.toFixed(2).replace(/\.?0+$/, ""));
			set("iron", iron.toFixed(2).replace(/\.?0+$/, ""));
			set("potassium", potassium.toFixed(2).replace(/\.?0+$/, ""));
			set("protein", protein.toFixed(2).replace(/\.?0+$/, ""));
			set("fiber", fiber.toFixed(2).replace(/\.?0+$/, ""));
			set("fat", fat.toFixed(2).replace(/\.?0+$/, ""));
			set("sodium", sodium.toFixed(2).replace(/\.?0+$/, ""));
			set("carbs", carbs.toFixed(2).replace(/\.?0+$/, ""));
			set("sugar", sugar.toFixed(2).replace(/\.?0+$/, ""));
			set("VOCAB", vocab);
			squiffy.story.go("results");
		},
		'passages': {
		},
	},
	'results': {
		'text': "<p>{style_white}</p>\n<p>{@vitaminA-=0}\n{@vitaminB-=0}\n{@vitaminC-=0}\n{@vitaminE-=0}\n{@calcium-=0}\n{@iron-=0}\n{@potassium-=0}\n{@protein-=0}\n{@fiber-=0}\n{@fat-=0}\n{@sodium-=0}\n{@carbs-=0}\n{@sugar-=0}</p>\n<table>\n<thead>\n<tr>\n<th style=\"text-align:left\">{Ro}Vitamin{bot}</th>\n<th></th>\n<th style=\"text-align:left\">{Ro}HowMuch{bot}</th>\n<th></th>\n<th style=\"text-align:left\">{Ro}Enough{bot}</th>\n</tr>\n</thead>\n<tbody>\n<tr>\n<td style=\"text-align:left\"><u>🤸🏿🛌🏻👍🏽Glow🧘🏻‍♀️🩹🙌🏿</td>\n<td>&nbsp;&nbsp;</td>\n<td style=\"text-align:left\"><u>How much?</td>\n<td>{sp}</td>\n<td style=\"text-align:left\"><u>Is it enough?</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Vitamin A:</td>\n<td></td>\n<td style=\"text-align:left\">{vitaminA} IU</td>\n<td></td>\n<td style=\"text-align:left\">{if vitaminA&lt;1000:{no} (&lt;1000)}{if vitaminA&gt;=1000:{if vitaminA&lt;=3000:{ok}}}{if vitaminA&gt;3000:That&#39;s a lot! (&gt;3000) It <em>may</em> be too much, but it&#39;s probably OK.}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Vitamin B12:</td>\n<td></td>\n<td style=\"text-align:left\">{vitaminB} ug</td>\n<td></td>\n<td style=\"text-align:left\">{if vitaminB&lt;2.4:{no} (&lt;2.4)}{if vitaminB&gt;2.4:{if vitaminB&lt;=10:{ok}}}{if vitaminB&gt;10:{too} (&gt;10)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Vitamin C:</td>\n<td></td>\n<td style=\"text-align:left\">{vitaminC} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if vitaminC&lt;45:{no} (&lt;45)}{if vitaminC&gt;=45:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Vitamin E:</td>\n<td></td>\n<td style=\"text-align:left\">{vitaminE} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if vitaminE&lt;11:{no} (&lt;11)}{if vitaminE&gt;=11:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Potassium 鉀:</td>\n<td></td>\n<td style=\"text-align:left\">{potassium} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if potassium&lt;4500:{no} (&lt;4500)}{if potassium&gt;=4500:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Fiber 膳食纖維:</td>\n<td></td>\n<td style=\"text-align:left\">{fiber} g</td>\n<td></td>\n<td style=\"text-align:left\">{if fiber&lt;15:{no} (&lt;15)}{if fiber&gt;=15:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n<td></td>\n<td style=\"text-align:left\"></td>\n<td></td>\n<td style=\"text-align:left\"></td>\n<td><br></td>\n</tr>\n<tr>\n<td style=\"text-align:left\"><u>📈🤱🏻👶🏾Grow🧒🏽👩🏿👩🏽‍🦳</td>\n<td>&nbsp;&nbsp;</td>\n<td style=\"text-align:left\"><u>How much?</td>\n<td>{sp}</td>\n<td style=\"text-align:left\"><u>Is it enough?</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Calcium 鈣:</td>\n<td></td>\n<td style=\"text-align:left\">{calcium} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if calcium&lt;1300:{no} (&lt;1300)}{if calcium&gt;=1300:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Protein 粗蛋白:</td>\n<td></td>\n<td style=\"text-align:left\">{protein} g</td>\n<td></td>\n<td style=\"text-align:left\">{if protein&lt;34:{no} (&lt;34)}{if protein&gt;=34:{if protein&lt;70:{ok}}}{if protein&gt;=70:{too} (&gt;70)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Iron 鐵:</td>\n<td></td>\n<td style=\"text-align:left\">{iron} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if iron&lt;11:{no} (&lt;11)}{if iron&gt;=11:{ok}}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n<td></td>\n<td style=\"text-align:left\"></td>\n<td></td>\n<td style=\"text-align:left\"></td>\n<td><br></td>\n</tr>\n<tr>\n<td style=\"text-align:left\"><u>⛹🏻‍♀️🏊🏾‍♂🕺🏻️Go🤾🏽‍♂️🚣🏿‍♀💃🏽️</td>\n<td>&nbsp;&nbsp;</td>\n<td style=\"text-align:left\"><u>How much?</td>\n<td>{sp}</td>\n<td style=\"text-align:left\"><u>Is it enough?</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Fat 粗脂肪:</td>\n<td></td>\n<td style=\"text-align:left\">{fat} g</td>\n<td></td>\n<td style=\"text-align:left\">{if fat&lt;72:{no} (&lt;72)}{if fat&gt;=72:{if fat&lt;86:{ok}}}{if fat&gt;=86:{too} (&gt;86)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Carbs 碳水化合物:</td>\n<td></td>\n<td style=\"text-align:left\">{carbs} g</td>\n<td></td>\n<td style=\"text-align:left\">{if carbs&lt;130:{no} (&lt;130)}{if carbs&gt;=130:{if carbs&lt;260:{ok}}}{if carbs&gt;=260:{too} (&gt;260)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">--------------------</td>\n<td></td>\n<td style=\"text-align:left\">------------------</td>\n<td></td>\n<td style=\"text-align:left\">--------------------</td>\n<td><br></td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Sugar 糖質總量:</td>\n<td></td>\n<td style=\"text-align:left\">{sugar} g</td>\n<td></td>\n<td style=\"text-align:left\">{if sugar&lt;25:{ok}}{if sugar&gt;=25:{too} (&gt;24)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n<tr>\n<td style=\"text-align:left\">Sodium 鈉/鹽巴:</td>\n<td></td>\n<td style=\"text-align:left\">{sodium} mg</td>\n<td></td>\n<td style=\"text-align:left\">{if sodium&lt;2200:{ok}}{if sodium&gt;=2200:{too} (&gt;2200)}</td>\n</tr>\n<tr>\n<td style=\"text-align:left\"></td>\n</tr>\n</tbody>\n</table>\n<p><small><small><a class=\"squiffy-link link-section\" data-section=\"Glossary\" role=\"link\" tabindex=\"0\">Foods I can read.</a></small></small></p>",
		'attributes': ["no = That's not enough.","ok = That's enough.","too = That's too much.","sp = &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"],
		'js': function() {
			squiffy.get("VOCAB");
		},
		'passages': {
			'Listen': {
				'text': "",
				'js': function() {
					var Listen = squiffy.get("Listen");
					window.open("https://translate.google.com/?sl=en&tl=zh-TW&text=" + Listen);
				},
			},
		},
	},
	'JS': {
		'text': "<p>{style_white}</p>\n<p><em>Search a food through the NutritionData website or the Taiwan FDA website. Enter the amount for one serving. Copy the entire page for that food (Ctrl + A, Ctrl + C). Then come back to this page.</em></p>\n<p>Taiwan FDA Search: <input id=\"search1\"><a class=\"squiffy-link link-section\" data-section=\"Search\" role=\"link\" tabindex=\"0\">Search</a> <br></p>\n<p>NutritionData Search: <input id=\"search2\"><a class=\"squiffy-link link-section\" data-section=\"Search2\" role=\"link\" tabindex=\"0\">Search</a></p>",
		'passages': {
		},
	},
	'Search2': {
		'text': "<p><em>Now paste everything (Ctrl + V) into the box below.</em><br>\nNutritionData Facts: <input id=\"nutrition\"> <a class=\"squiffy-link link-section\" data-section=\"Make JS2\" role=\"link\" tabindex=\"0\">Make JS</a></p>",
		'js': function() {
			window.open('https://nutritiondata.self.com/foods-' + squiffy.get("search2") + '000000000000000000000.html');
		},
		'passages': {
		},
	},
	'Search': {
		'text': "<p><em>Now paste everything (Ctrl + V) into the box below.</em><br>\nFDA Facts: <input id=\"nutrition\"> <a class=\"squiffy-link link-section\" data-section=\"Make JS\" role=\"link\" tabindex=\"0\">Make JS</a></p>",
		'js': function() {
			var search1 = squiffy.get("search1");
			window.open("https://consumer.fda.gov.tw/Food/tfnd.aspx?nodeID=178&k=" + encodeURI(search1));
		},
		'passages': {
		},
	},
	'Make JS': {
		'text': "<p>{if VA&lt;0:{@VA=0}} {if VB&lt;0:{@VB=0}} {if VC&lt;0:{@VC=0}} {if VE&lt;0:{@VE=0}} {if Ca&lt;0:{@Ca=0}} {if Fe&lt;0:{@Fe=0}} {if Pt&lt;0:{@Pt=0}} {if Pr&lt;0:{@Pr=0}} {if Fi&lt;0:{@Fi=0}} {if Fa&lt;0:{@Fa=0}} {if So&lt;0:{@So=0}} {if Crb&lt;0:{@Crb=0}} {if Sgr&lt;0:{@Sgr=0}}</p>\n<p><em>Here&#39;s the javascript to paste into this Squiffy.</em> {Javascript}</p>\n<p>I want to <a class=\"squiffy-link link-section\" data-section=\"change the English name\" role=\"link\" tabindex=\"0\">change the English name</a> to <input id=\"whatFood\">.</p>",
		'attributes': ["break = <br>&nbsp;&nbsp;&nbsp;&nbsp;","P = <span contenteditable=\"true\"></span>"],
		'js': function() {
			var nutrition = squiffy.get("nutrition")
			
			var whatFood = nutrition.substring(
			nutrition.lastIndexOf("樣品英文名稱"), 
			nutrition.lastIndexOf("內容物描述")
			);
			squiffy.set("whatFood", whatFood.split(" ")[2].toLowerCase().replace(/[.,:;]/g, ""));
			
			var VAline = nutrition.substring(
			nutrition.lastIndexOf("維生素A總量(IU)"), 
			nutrition.lastIndexOf("視網醇當量(RE)")
			);
			var VA = VAline.split("\t")[6];
			squiffy.set("VA", VA.split(" ")[0]);
			
			var VBline = nutrition.substring(
			nutrition.lastIndexOf("維生素B12"), 
			nutrition.lastIndexOf("葉酸")
			);
			var VB = VBline.split("\t")[6];
			squiffy.set("VB", VB.split(" ")[0]);
			
			var VCline = nutrition.substring(
			nutrition.lastIndexOf("維生素C"), 
			nutrition.lastIndexOf("水解胺基酸總量")
			);
			var VC = VCline.split("\t")[6];
			squiffy.set("VC", VC.split(" ")[0]);
			
			var VEline = nutrition.substring(
			nutrition.lastIndexOf("維生素E總量"), 
			nutrition.lastIndexOf("α-維生素E當量(α-TE)")
			);
			var VE = VEline.split("\t")[6];
			squiffy.set("VE", VE.split(" ")[0]);
			
			var Caline = nutrition.substring(
			nutrition.lastIndexOf("鈣"), 
			nutrition.lastIndexOf("鎂")
			);
			var Ca = Caline.split("\t")[6];
			squiffy.set("Ca", Ca.split(" ")[0]);
			var Feline = nutrition.substring(
			nutrition.lastIndexOf("鐵"), 
			nutrition.lastIndexOf("鋅")
			);
			var Fe = Feline.split("\t")[6];
			squiffy.set("Fe", Fe.split(" ")[0]);
			var Ptline = nutrition.substring(
			nutrition.lastIndexOf("鉀"), 
			nutrition.lastIndexOf("鈣")
			);
			var Pt = Ptline.split("\t")[6];
			squiffy.set("Pt", Pt.split(" ")[0]);
			
			var Prline = nutrition.substring(
			nutrition.lastIndexOf("粗蛋白"), 
			nutrition.lastIndexOf("粗脂肪")
			);
			var Pr = Prline.split("\t")[6];
			squiffy.set("Pr", Pr.split(" ")[0]);
			
			var Filine = nutrition.substring(
			nutrition.lastIndexOf("膳食纖維"), 
			nutrition.lastIndexOf("糖質總量")
			);
			var Fi = Filine.split("\t")[6];
			squiffy.set("Fi", Fi.split(" ")[0]);
			
			var Faline = nutrition.substring(
			nutrition.lastIndexOf("粗脂肪"), 
			nutrition.lastIndexOf("飽和脂肪")
			);
			var Fa = Faline.split("\t")[6];
			squiffy.set("Fa", Fa.split(" ")[0]);
			var Soline = nutrition.substring(
			nutrition.lastIndexOf("鈉"), 
			nutrition.lastIndexOf("鉀")
			);
			var So = Soline.split("\t")[6];
			squiffy.set("So", So.split(" ")[0]);
			
			var Crbline = nutrition.substring(
			nutrition.lastIndexOf("總碳水化合物"), 
			nutrition.lastIndexOf("膳食纖維")
			);
			var Crb = Crbline.split("\t")[6];
			squiffy.set("Crb", Crb.split(" ")[0]);
			var Sgrline = nutrition.substring(
			nutrition.lastIndexOf("糖質總量"), 
			nutrition.lastIndexOf("葡萄糖")
			);
			var Sgr = Sgrline.split("\t")[6];
			squiffy.set("Sgr", Sgr.split(" ")[0]);
		},
		'passages': {
		},
	},
	'Make JS2': {
		'text': "<p>{if VA&lt;0:{@VA=0}} {if VB&lt;0:{@VB=0}} {if VC&lt;0:{@VC=0}} {if VE&lt;0:{@VE=0}} {if Ca&lt;0:{@Ca=0}} {if Fe&lt;0:{@Fe=0}} {if Pt&lt;0:{@Pt=0}} {if Pr&lt;0:{@Pr=0}} {if Fi&lt;0:{@Fi=0}} {if Fa&lt;0:{@Fa=0}} {if So&lt;0:{@So=0}} {if Crb&lt;0:{@Crb=0}} {if Sgr&lt;0:{@Sgr=0}}</p>\n<p><em>Here&#39;s the javascript to paste into this Squiffy.</em> {Javascript}</p>\n<p>I want to <a class=\"squiffy-link link-section\" data-section=\"change the English name\" role=\"link\" tabindex=\"0\">change the English name</a> to <input id=\"whatFood\">.</p>",
		'attributes': ["break = <br>&nbsp;&nbsp;&nbsp;&nbsp;","P = <span contenteditable=\"true\"></span>"],
		'js': function() {
			var nutrition = squiffy.get("nutrition")
			
			var whatFood = nutrition.substring(
			nutrition.lastIndexOf("Add to My Foods"), 
			nutrition.lastIndexOf("Serving size:")
			);
			squiffy.set("whatFood", whatFood.split(" ")[4].toLowerCase().replace(/[.,:;]/g, ""));
			
			var VAline = nutrition.substring(
			nutrition.lastIndexOf("Vitamin A"), 
			nutrition.lastIndexOf("Vitamin C")
			);
			var VA = VAline.split("A")[1];
			squiffy.set("VA", VA.split("I")[0]);
			
			    var VBline = nutrition.substring(
			nutrition.lastIndexOf("Vitamin B12"), 
			nutrition.lastIndexOf("Pantothenic")
			);
			var VB = VBline.split("2")[1];
			squiffy.set("VB", VB.split("m")[0]);
			
			    var VCline = nutrition.substring(
			nutrition.lastIndexOf("Vitamin C"), 
			nutrition.lastIndexOf("Vitamin D")
			);
			var VC = VCline.split("C")[1];
			squiffy.set("VC", VC.split("m")[0]);
			
			var VEline = nutrition.substring(
			nutrition.lastIndexOf("Tocopherol"), 
			nutrition.lastIndexOf("Vitamin K")
			);
			var VE = VEline.split("\)")[1];
			squiffy.set("VE", VE.split("m")[0]);
			
			var Caline = nutrition.substring(
			nutrition.lastIndexOf("Calcium"), 
			nutrition.lastIndexOf("Iron")
			);
			var Ca = Caline.split("m")[1];
			squiffy.set("Ca", Ca.split("mg")[0]);
			
			var Feline = nutrition.substring(
			nutrition.lastIndexOf("Calcium"), 
			nutrition.lastIndexOf("Magnesium")
			);
			var Fe = Feline.split("Iron")[1];
			squiffy.set("Fe", Fe.split("mg")[0]);
			
			var Ptline = nutrition.substring(
			nutrition.lastIndexOf("Potassium"), 
			nutrition.lastIndexOf("Sodium")
			);
			var Pt = Ptline.split("m")[1];
			squiffy.set("Pt", Pt.split(" ")[0]);
			
			var Prline = nutrition.substring(
			nutrition.lastIndexOf("DV Protein"), 
			nutrition.lastIndexOf("Vitamins Amounts")
			);
			var Pr = Prline.split("n")[1];
			squiffy.set("Pr", Pr.split("g")[0]);
			
			var Filine = nutrition.substring(
			nutrition.lastIndexOf("Fiber"), 
			nutrition.lastIndexOf("Starch")
			);
			var Fi = Filine.split("r")[1];
			squiffy.set("Fi", Fi.split("g")[0]);
			
			var Faline = nutrition.substring(
			nutrition.lastIndexOf("Total Fat"), 
			nutrition.lastIndexOf("Saturated")
			);
			var Fa = Faline.split("at")[1];
			squiffy.set("Fa", Fa.split("g")[0]);
			
			var Soline = nutrition.substring(
			nutrition.lastIndexOf("Sodium"), 
			nutrition.lastIndexOf("Zinc")
			);
			var So = Soline.split("m")[1];
			squiffy.set("So", So.split("mg")[0]);
			
			var Crbline = nutrition.substring(
			nutrition.lastIndexOf("Total Carbohydrate"), 
			nutrition.lastIndexOf("Dietary")
			);
			var Crb = Crbline.split("e")[1];
			squiffy.set("Crb", Crb.split("g")[0]);
			
			var Sgrline = nutrition.substring(
			nutrition.lastIndexOf("Starch"), 
			nutrition.lastIndexOf("Fats \&")
			);
			squiffy.set("Sgrline", Sgrline);
			var Sgr = Sgrline.split("rs")[1];
			squiffy.set("Sgr", Sgr.split("g")[0]);
			
		},
		'passages': {
		},
	},
	'change the English name': {
		'text': "<p>{Javascript}</p>",
		'passages': {
		},
	},
	'Javascript': {
		'text': "<p>{style_white}</p>\n<div> {break}var {whatFood} = squiffy.get(&quot;{whatFood}&quot;);{break}var vocab = vocab + &quot;, &quot; + &quot;{whatFood}&quot;;{break}var {whatFood}s = squiffy.get(&quot;{whatFood}s&quot;);{break}&nbsp;&nbsp;&nbsp;&nbsp; if ({whatFood}s &gt; 0)&lcub;var {whatFood} = {whatFood} + {whatFood}s &ast; 2&rcub;;{break}var vitaminA = vitaminA + {whatFood} &ast; {VA};{break}var vitaminB = vitaminB + {whatFood} * {VB};{break}var vitaminC = vitaminC + {whatFood} &ast; {VC}; {break}var vitaminE = vitaminE + {whatFood} &ast; {VE};{break}var calcium = calcium + {whatFood} &ast; {Ca};{break}var iron = iron + {whatFood} &ast; {Fe};{break}var potassium = potassium + {whatFood} &ast; {Pt};{break}var protein = protein + {whatFood} &ast; {Pr};{break}var fiber = fiber + {whatFood} &ast; {Fi};{break}var fat = fat + {whatFood} &ast; {Fa};{break}var sodium = sodium + {whatFood} &ast; {So};{break}var carbs = carbs + {whatFood} &ast; {Crb};{break}var sugar = sugar + {whatFood} &ast; {Sgr};</div>",
		'passages': {
		},
	},
	'Glossary': {
		'text': "<p>{style_white}\n<strong>I understand these {many} food words:</strong> {vocab}</p>",
		'js': function() {
			var vocab = squiffy.get("VOCAB")
			var vocab = vocab.split(',').sort();
			squiffy.set("vocab", vocab);
			squiffy.set("many", vocab.length);
		},
		'passages': {
		},
	},
}
})();
