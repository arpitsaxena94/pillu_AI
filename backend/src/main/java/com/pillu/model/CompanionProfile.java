package com.pillu.model;

import jakarta.persistence.*;

@Entity
@Table(name = "pillu_companion")
public class CompanionProfile {
    @Id
    private Long id = 1L;
    @Column(nullable = false, length = 160) private String name = "";
    @Column(length = 160) private String role = "";
    @Column(length = 2000) private String personality = "";
    @Column(length = 2000) private String bio = "";
    @Column(length = 2000) private String traits = "";
    @Column(length = 2000) private String quirks = "";
    @Column(length = 2000) private String backstory = "";
    @Column(length = 1000) private String imageUrl = "";
    @Column(length = 200) private String sourceSession = "";
    @Column(length = 40) private String sourceCharacterId = "";
    @Column(length = 20) private String voiceStyle = "anime-girl";

    public CompanionProfile() {}
    public Long getId(){return id;} public void setId(Long v){id=v;}
    public String getName(){return name;} public void setName(String v){name=v==null?"":v;}
    public String getRole(){return role;} public void setRole(String v){role=v==null?"":v;}
    public String getPersonality(){return personality;} public void setPersonality(String v){personality=v==null?"":v;}
    public String getBio(){return bio;} public void setBio(String v){bio=v==null?"":v;}
    public String getTraits(){return traits;} public void setTraits(String v){traits=v==null?"":v;}
    public String getQuirks(){return quirks;} public void setQuirks(String v){quirks=v==null?"":v;}
    public String getBackstory(){return backstory;} public void setBackstory(String v){backstory=v==null?"":v;}
    public String getImageUrl(){return imageUrl;} public void setImageUrl(String v){imageUrl=v==null?"":v;}
    public String getSourceSession(){return sourceSession;} public void setSourceSession(String v){sourceSession=v==null?"":v;}
    public String getSourceCharacterId(){return sourceCharacterId;} public void setSourceCharacterId(String v){sourceCharacterId=v==null?"":v;}
    public String getVoiceStyle(){return voiceStyle;} public void setVoiceStyle(String v){voiceStyle=v==null?"anime-girl":v;}
}
