// Guided tours for the 3D map: the camera flies stop to stop, tracing the route as it goes.
// Stops are place names exactly as in constants/places.ts (resolved to map markers at runtime;
// a name that no longer exists is skipped).

export interface MapTour {
    id: string;
    name: string;
    nameHi: string;
    blurb: string;
    blurbHi: string;
    stops: string[];
}

export const TOURS: MapTour[] = [
    {
        id: "royal-jaipur",
        name: "Royal Jaipur",
        nameHi: "शाही जयपुर",
        blurb: "Hill forts, a water palace and the Pink City's icons",
        blurbHi: "पहाड़ी किले, जल महल और गुलाबी शहर की पहचान",
        stops: ["Amber Fort", "Jaigarh Fort", "Nahargarh Fort", "Jal Mahal", "Hawa Mahal", "City Palace Jaipur", "Jantar Mantar Jaipur"],
    },
    {
        id: "desert-circuit",
        name: "Desert Circuit",
        nameHi: "मरुस्थल यात्रा",
        blurb: "The Blue City, the Golden City and the dunes of the Thar",
        blurbHi: "नीला शहर, सुनहरा शहर और थार के धोरे",
        stops: ["Mehrangarh Fort", "Umaid Bhawan Palace", "Jaisalmer Fort", "Patwon Ki Haveli", "Sam Sand Dunes", "Junagarh Fort", "Karni Mata Temple"],
    },
    {
        id: "mewar-forts",
        name: "Lakes & Forts of Mewar",
        nameHi: "मेवाड़ की झीलें और किले",
        blurb: "Udaipur's lakes, Kumbhalgarh's great wall and Chittorgarh",
        blurbHi: "उदयपुर की झीलें, कुंभलगढ़ की दीवार और चित्तौड़गढ़",
        stops: [
            "City Palace Udaipur",
            "Lake Pichola",
            "Fateh Sagar Lake",
            "Ranakpur Jain Temple",
            "Kumbhalgarh Fort",
            "Chittorgarh Fort",
            "Vijay Stambh Chittorgarh",
        ],
    },
    {
        id: "sacred-wild",
        name: "Sacred & Wild",
        nameHi: "आस्था और वन्यजीवन",
        blurb: "Pilgrim towns, a stepwell and tiger country",
        blurbHi: "तीर्थ नगर, बावड़ी और बाघों का इलाका",
        stops: ["Ajmer Sharif Dargah", "Pushkar Lake & Brahma Temple", "Chand Baori", "Bhangarh Fort", "Ranthambore National Park", "Keoladeo National Park"],
    },
];
